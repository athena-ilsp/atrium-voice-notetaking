import csv
import io
import os
import re
import json
import shutil
import uuid
import zipfile
from datetime import datetime, timedelta, timezone
from io import BytesIO
from typing import List, Optional

import jwt
import requests
from dotenv import load_dotenv
from fastapi import BackgroundTasks, Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader, OAuth2PasswordRequestForm
from fastapi.responses import FileResponse, StreamingResponse
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text, create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import joinedload, relationship, sessionmaker, Session
from pydub import AudioSegment

# Load environment variables
load_dotenv()

SERVER_HOST = os.getenv("SERVER_HOST", "0.0.0.0")
SERVER_PORT = int(os.getenv("SERVER_PORT", "9500"))
DATABASE_NAME = os.getenv("DATABASE_NAME", "archeonotes.db")
POSTGRES_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
ASR_API_URL = os.getenv("ASR_API_URL", "http://0.0.0.0:18040")
NER_API_URL = os.getenv("NER_API_URL", "https://nlp.ilsp.gr/atrium-api/")

# Database Setup
DATABASE_URL = (
    f"postgresql://{os.getenv('POSTGRES_USER', 'archeonotes')}:"
    f"{os.getenv('POSTGRES_PASSWORD', 'secret')}@db:"
    f"{os.getenv('POSTGRES_PORT', '5432')}/"
    f"{os.getenv('POSTGRES_DB', 'archeonotes')}"
)

engine = create_engine(DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

# Authentication Configuration
SECRET_KEY = "supersecretkey"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 120

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
#oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
oauth2_scheme = APIKeyHeader(name="Authorization")


# Define Database Models
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True, nullable=True)
    native_language = Column(String, nullable=True)
    hashed_password = Column(String)


class ContextSheet(Base):
    __tablename__ = "context_sheets"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(String)
    interpretation = Column(String, nullable=True)
    annotated_description = Column(Text, nullable=True)
    annotated_interpretation = Column(Text, nullable=True)
    context_sheet_type = Column(String)
    recording_filename = Column(String, nullable=True)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")


# Create Tables
Base.metadata.create_all(bind=engine)

app = FastAPI()

frontend_origins = [
    "http://localhost:4000",
    "http://127.0.0.1:4000",
    "http://asimov.athenarc.gr:4000",
    "http://asimov.athenarc.gr",
    "http://asimov.athenarc.gr:3050",
    "http://localhost:3050",
    "http://127.0.0.1:3050",
    # Docker development ports
    "http://localhost:8080",
    "http://127.0.0.1:8080",
    "https://localhost:8443",
    "https://127.0.0.1:8443",
    "http://localhost:80",
    "http://127.0.0.1:80",
    "https://apps.ilsp.gr",
    "https://borges.ilsp.gr:4000",
]

# Add production domain origins if DOMAIN_NAME is set
domain_name = os.getenv('DOMAIN_NAME')
if domain_name and domain_name != 'localhost':
    # Production domain with standard ports (80 -> 443 redirect, 443 for HTTPS)
    frontend_origins.extend([
        f"https://{domain_name}",  # Standard HTTPS port 443
        f"http://{domain_name}",   # Standard HTTP port 80 (redirects to HTTPS)
        # Include custom ports for flexibility (if using non-standard setup)
        f"https://{domain_name}:8443",
        f"http://{domain_name}:8080",
    ])

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Type", "Content-Length", "Content-Disposition"],
)

# Create directories if they don't exist
os.makedirs("uploads", exist_ok=True)
os.makedirs("exports", exist_ok=True)

### Utility Functions ###
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_password_hash(password):
    return pwd_context.hash(password)


def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict, expires_delta: timedelta = None):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=15)
    )
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def authenticate_user(db, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.hashed_password):
        return None
    return user


def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
):
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        user = db.query(User).filter(User.username == username).first()
        if user is None:
            raise HTTPException(status_code=401, detail="Invalid token")

        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid token")


### User Authentication Endpoints ###
class UserCreate(BaseModel):
    username: str
    password: str
    email: Optional[str] = None
    selectedLanguage: Optional[str] = None


@app.post("/register")
async def register(user: UserCreate, db: Session = Depends(get_db)):
    existing_user = db.query(User).filter(User.username == user.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already taken")

    if user.email:
        email_exists = db.query(User).filter(User.email == user.email).first()
        if email_exists:
            raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = get_password_hash(user.password)
    new_user = User(
        username=user.username,
        email=user.email or None,
        native_language=user.selectedLanguage,
        hashed_password=hashed_password,
    )
    db.add(new_user)
    db.commit()
    return {"msg": "User registered successfully"}


@app.post("/token")
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)
):
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    access_token = create_access_token(
        {"sub": user.username}, timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    # Return user info along with the token
    return {
        "access_token": access_token,
        "token_type": "Bearer",
        "user_info": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "native_language": user.native_language,
        },
    }


@app.post("/refresh-token")
async def refresh_token(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """Refresh the access token for an authenticated user"""
    access_token = create_access_token(
        {"sub": user.username}, timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    )

    return {
        "access_token": access_token,
        "token_type": "Bearer",
        "user_info": {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "native_language": user.native_language,
        },
    }


### Context Sheet Endpoints ###


def _call_ner(text: str) -> str | None:
    """Call the NER endpoint and return the raw JSON response string, or None on failure."""
    try:
        response = requests.post(
            f"{NER_API_URL}/ner",
            json={"text": text},
            timeout=60,
        )
        if response.status_code == 200:
            return response.text
        print(f"NER endpoint returned {response.status_code}: {response.text}")
    except Exception as e:
        print(f"NER request failed: {e}")
    return None


def run_ner_annotation(sheet_id: int, description: str, interpretation: str | None):
    """Background task: annotate description and interpretation via NER and persist results."""
    db = SessionLocal()
    try:
        sheet = db.query(ContextSheet).filter(ContextSheet.id == sheet_id).first()
        if not sheet:
            return

        sheet.annotated_description = _call_ner(description)        # CHECKME: why is interpretation different from description?

        if interpretation:
            sheet.annotated_interpretation = _call_ner(interpretation)
        else:
            sheet.annotated_interpretation = None

        db.commit()
        print(f"NER annotation completed for context sheet {sheet_id}")
    except Exception as e:
        print(f"NER annotation failed for context sheet {sheet_id}: {e}")
        db.rollback()
    finally:
        db.close()


def generate_safe_filename(extension: str) -> str:
    """Generate a safe filename using UUID, removing any non-alphanumeric characters."""
    # Generate UUID and remove hyphens
    safe_uuid = str(uuid.uuid4()).replace('-', '')
    return f"{safe_uuid}.{extension}"


def convert_audio_to_mp3(input_path: str, output_path: str) -> bool:
    """Convert audio file to MP3 format using pydub"""
    try:
        # Load the audio file (pydub can handle various formats including weba/webm)
        audio = AudioSegment.from_file(input_path)
        
        # Export as MP3
        audio.export(output_path, format="mp3")
        
        return True
    except Exception as e:
        print(f"Error converting audio to MP3: {e}")
        return False


@app.post("/context-sheets/")
async def create_context_sheet(
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    description: str = Form(...),           # CHECKME: why is interpretation different from description?
    interpretation: str = Form(None),
    context_sheet_type: str = Form(None),
    audio: UploadFile = File(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Generate unique filename if audio is present
    recording_filename = None
    if audio:
        file_extension = (
            audio.filename.split(".")[-1] if "." in audio.filename else "webm"
        )
        # Sanitize the extension to be safe
        safe_extension = re.sub(r"[^a-zA-Z0-9]", "", file_extension)
        
        # Create uploads directory if it doesn't exist
        os.makedirs("uploads", exist_ok=True)
        
        # If it's a .weba file, save temporarily and convert to mp3
        if safe_extension.lower() in ['weba', 'webm']:
            # Save the original file temporarily
            temp_filename = generate_safe_filename(safe_extension)
            temp_file_path = os.path.join("uploads", temp_filename)
            with open(temp_file_path, "wb") as buffer:
                shutil.copyfileobj(audio.file, buffer)
            
            # Generate final MP3 filename
            recording_filename = generate_safe_filename("mp3")
            mp3_file_path = os.path.join("uploads", recording_filename)
            
            # Convert to MP3
            if convert_audio_to_mp3(temp_file_path, mp3_file_path):
                # Remove the temporary file after successful conversion
                os.remove(temp_file_path)
            else:
                # If conversion failed, keep the original file
                recording_filename = temp_filename
                raise HTTPException(status_code=500, detail="Audio conversion failed")
        else:
            # For other formats, save directly
            recording_filename = generate_safe_filename(safe_extension)
            file_path = os.path.join("uploads", recording_filename)
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(audio.file, buffer)

    # Create and save the context sheet with audio filename in a single call
    new_sheet = ContextSheet(
        title=title,
        description=description,
        interpretation=interpretation,
        created_by=user.id,
        context_sheet_type=context_sheet_type or "default",
        recording_filename=recording_filename,
    )
    db.add(new_sheet)
    db.commit()
    db.refresh(new_sheet)

    background_tasks.add_task(run_ner_annotation, new_sheet.id, description, interpretation)

    return {"msg": "Context sheet created", "id": new_sheet.id}


def _annotation_state(annotated_description: str | None, annotated_interpretation: str | None) -> int:
    """Return annotation state without parsing JSON.
    0 = NER not run (both fields empty)
    1 = NER ran but no entities found
    2 = NER ran and entities found
    """
    if not annotated_description and not annotated_interpretation:
        return 0
    combined = (annotated_description or "") + (annotated_interpretation or "")
    return 2 if '"label"' in combined else 1


@app.get("/context-sheets/")
async def get_context_sheets(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    sheets = db.query(ContextSheet).all()
    result = []
    for sheet in sheets:
        result.append({
            "id": sheet.id,
            "title": sheet.title,
            "description": sheet.description,
            "interpretation": sheet.interpretation,
            "context_sheet_type": sheet.context_sheet_type,
            "recording_filename": sheet.recording_filename,
            "created_by": sheet.created_by,
            "created_at": sheet.created_at,
            "can_edit": sheet.created_by == user.id,
            "annotation_state": _annotation_state(sheet.annotated_description, sheet.annotated_interpretation),
        })
    
    return result


@app.get("/context-sheets/{sheet_id}")
async def get_context_sheet(
    sheet_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # First try to find the sheet by ID and user ID (owned sheets)
    sheet = (
        db.query(ContextSheet)
        .options(joinedload(ContextSheet.user))
        .filter(ContextSheet.id == sheet_id)
        .first()
    )
    
    if not sheet:
        raise HTTPException(status_code=404, detail="Context Sheet not found")
        
    # Determine if the user can edit this sheet
    can_edit = sheet.created_by == user.id
    
    # Return the sheet with an extra field indicating edit permission
    return {
        "id": sheet.id,
        "title": sheet.title,
        "description": sheet.description,
        "interpretation": sheet.interpretation,
        "annotated_description": json.loads(sheet.annotated_description) if sheet.annotated_description else None,
        "annotated_interpretation": json.loads(sheet.annotated_interpretation) if sheet.annotated_interpretation else None,
        "context_sheet_type": sheet.context_sheet_type,
        "recording_filename": sheet.recording_filename,
        "created_by": sheet.created_by,
        "created_at": sheet.created_at,
        "can_edit": can_edit
    }


@app.delete("/context-sheets/{sheet_id}")
async def delete_context_sheet(
    sheet_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sheet = (
        db.query(ContextSheet)
        .options(joinedload(ContextSheet.user))
        .filter(ContextSheet.id == sheet_id, ContextSheet.created_by == user.id)
        .first()
    )
    if not sheet:
        raise HTTPException(status_code=404, detail="Context Sheet not found")

    db.delete(sheet)
    db.commit()
    return {"msg": "Context sheet deleted"}


@app.put("/context-sheets/{sheet_id}")
async def update_context_sheet(
    sheet_id: int,
    background_tasks: BackgroundTasks,
    title: str = Form(...),
    description: str = Form(...),
    interpretation: str = Form(None),
    context_sheet_type: str = Form(None),
    audio: UploadFile = File(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Check if the sheet exists and belongs to the user
    sheet = (
        db.query(ContextSheet)
        .filter(ContextSheet.id == sheet_id, ContextSheet.created_by == user.id)
        .first()
    )
    if not sheet:
        raise HTTPException(status_code=404, detail="Context Sheet not found")
        
    # Handle audio file if provided
    if audio:
        # Delete old audio file if exists
        if sheet.recording_filename:
            old_file_path = os.path.join("uploads", sheet.recording_filename)
            if os.path.exists(old_file_path):
                os.remove(old_file_path)
        
        # Save new audio file
        file_extension = (
            audio.filename.split(".")[-1] if "." in audio.filename else "webm"
        )
        # Sanitize the extension to be safe
        safe_extension = re.sub(r"[^a-zA-Z0-9]", "", file_extension)

        # Create uploads directory if it doesn't exist
        os.makedirs("uploads", exist_ok=True)
        
        # If it's a .weba file, save temporarily and convert to mp3
        if safe_extension.lower() in ['weba', 'webm']:
            # Save the original file temporarily
            temp_filename = generate_safe_filename(safe_extension)
            temp_file_path = os.path.join("uploads", temp_filename)
            with open(temp_file_path, "wb") as buffer:
                shutil.copyfileobj(audio.file, buffer)
            
            # Generate final MP3 filename
            recording_filename = generate_safe_filename("mp3")
            mp3_file_path = os.path.join("uploads", recording_filename)
            
            # Convert to MP3
            if convert_audio_to_mp3(temp_file_path, mp3_file_path):
                # Remove the temporary file after successful conversion
                os.remove(temp_file_path)
            else:
                # If conversion failed, keep the original file
                recording_filename = temp_filename
                raise HTTPException(status_code=500, detail="Audio conversion failed")
        else:
            # For other formats, save directly
            recording_filename = generate_safe_filename(safe_extension)
            file_path = os.path.join("uploads", recording_filename)
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(audio.file, buffer)
            
        sheet.recording_filename = recording_filename
    
    # Update other fields
    sheet.title = title
    sheet.description = description
    sheet.interpretation = interpretation if interpretation else None
    if context_sheet_type:
        sheet.context_sheet_type = context_sheet_type
    
    # Save changes
    db.commit()
    db.refresh(sheet)

    background_tasks.add_task(run_ner_annotation, sheet.id, description, interpretation)

    return {"msg": "Context sheet updated", "id": sheet.id}


@app.post("/transcribe/")
async def transcribe_audio(file: UploadFile = File(...)):
    file_location = f"uploads/{file.filename}"
    os.makedirs("uploads", exist_ok=True)

    # Save the file locally
    with open(file_location, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Send the file to ASR API for transcription
    try:
        with open(file_location, "rb") as audio_file:
            response = requests.post(ASR_API_URL, files={"file": audio_file})

        if response.status_code == 200:
            transcription = response.json().get(
                "transcription", "No transcription available."
            )
        else:
            transcription = "Error in ASR processing."

    except Exception as e:
        transcription = f"ASR request failed: {str(e)}"

    return {"filename": file.filename, "transcription": transcription}


### Export Context Sheets ###


def _extract_ner_entities(annotated_json_str: str | None) -> list[dict]:
    """Extract a flat list of {label, text} dicts from a NER annotation JSON string."""
    if not annotated_json_str:
        return []
    try:
        data = json.loads(annotated_json_str)
    except (json.JSONDecodeError, TypeError):
        return []
    entities = []
    for sentence in data.get("sentences", []):
        for ent in sentence.get("ents", []):
            entities.append({"label": ent.get("label", ""), "text": ent.get("text", "")})
    return entities


def _sanitize_path_component(value: str | None, placeholder: str = "untitled") -> str:
    """Return a filesystem-safe path component with a non-empty fallback."""
    if value is None:
        return placeholder

    # Remove invalid Windows filename chars and control chars.
    sanitized = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "", value)
    # Collapse whitespace and trim trailing dots/spaces (invalid on Windows paths).
    sanitized = re.sub(r"\s+", " ", sanitized).strip().rstrip(". ")

    return sanitized or placeholder


@app.get("/export/")
async def export_context_sheets(
    sheet_ids: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    parsed_ids: List[int] = []
    for raw in sheet_ids.split(","):
        raw = raw.strip()
        if not raw:
            continue
        try:
            parsed_ids.append(int(raw))
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid sheet id: {raw}")

    if not parsed_ids:
        raise HTTPException(status_code=400, detail="No sheet ids provided")

    sheets = (
        db.query(ContextSheet)
        .filter(ContextSheet.id.in_(parsed_ids))
        .all()
    )

    if not sheets:
        raise HTTPException(status_code=404, detail="No context sheets found for the given ids")

    found_ids = {s.id for s in sheets}
    missing = [sid for sid in parsed_ids if sid not in found_ids]
    if missing:
        raise HTTPException(status_code=404, detail=f"Context sheets not found: {missing}")

    zip_buffer = BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for sheet in sheets:
            date_str = sheet.created_at.strftime("%Y-%m-%d") if sheet.created_at else "unknown"
            safe_title = _sanitize_path_component(sheet.title)
            folder_name = f"{safe_title}_{date_str}"

            # --- CSV with NER annotations ---
            descr_ents = _extract_ner_entities(sheet.annotated_description)
            inter_ents = _extract_ner_entities(sheet.annotated_interpretation)
            num_rows = max(1, len(descr_ents), len(inter_ents))

            csv_buffer = BytesIO()
            text_wrapper = io.TextIOWrapper(csv_buffer, encoding="utf-8", newline="")
            fieldnames = [
                "ctx number", "Description", "Interpretation",
                "Ann_Descr_Label", "Ann_Descr_Text",
                "Ann_Inter_Label", "Ann_Inter_Text",
            ]
            writer = csv.DictWriter(text_wrapper, fieldnames=fieldnames)
            writer.writeheader()

            for i in range(num_rows):
                row = {f: "" for f in fieldnames}
                if i == 0:
                    row["ctx number"] = sheet.title
                    row["Description"] = sheet.description
                    row["Interpretation"] = sheet.interpretation or ""
                if i < len(descr_ents):
                    row["Ann_Descr_Label"] = descr_ents[i]["label"]
                    row["Ann_Descr_Text"] = descr_ents[i]["text"]
                if i < len(inter_ents):
                    row["Ann_Inter_Label"] = inter_ents[i]["label"]
                    row["Ann_Inter_Text"] = inter_ents[i]["text"]
                writer.writerow(row)

            text_wrapper.flush()
            text_wrapper.detach()
            zf.writestr(f"{folder_name}/{folder_name}.csv", csv_buffer.getvalue())

            # --- Audio file ---
            if sheet.recording_filename:
                audio_path = os.path.join("uploads", sheet.recording_filename)
                if os.path.exists(audio_path):
                    zf.write(audio_path, f"{folder_name}/{sheet.recording_filename}")

    zip_buffer.seek(0)

    if len(sheets) == 1:
        date_str = sheets[0].created_at.strftime("%Y-%m-%d") if sheets[0].created_at else "unknown"
        safe_title = _sanitize_path_component(sheets[0].title)
        zip_filename = f"{safe_title}_{date_str}.zip"
    else:
        zip_filename = "context_sheets_export.zip"

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{zip_filename}"'},
    )


@app.get("/export-all/")
async def export_all_context_sheets(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sheets = db.query(ContextSheet).all()

    if not sheets:
        raise HTTPException(status_code=404, detail="No context sheets found")

    zip_buffer = BytesIO()
    with zipfile.ZipFile(zip_buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for sheet in sheets:
            date_str = sheet.created_at.strftime("%Y-%m-%d") if sheet.created_at else "unknown"
            safe_title = _sanitize_path_component(sheet.title)
            folder_name = f"{safe_title}_{date_str}"

            csv_buffer = BytesIO()
            text_wrapper = io.TextIOWrapper(csv_buffer, encoding="utf-8", newline="")
            fieldnames = ["ctx number", "Description", "Interpretation"]
            writer = csv.DictWriter(text_wrapper, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerow({
                "ctx number": sheet.title,
                "Description": sheet.description,
                "Interpretation": sheet.interpretation or "",
            })
            text_wrapper.flush()
            text_wrapper.detach()
            zf.writestr(f"{folder_name}/{folder_name}.csv", csv_buffer.getvalue())

            if sheet.recording_filename:
                audio_path = os.path.join("uploads", sheet.recording_filename)
                if os.path.exists(audio_path):
                    zf.write(audio_path, f"{folder_name}/{sheet.recording_filename}")

    zip_buffer.seek(0)

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": 'attachment; filename="context_sheets_export_all.zip"'},
    )


### Recording File Serving ###
# DO NOT mount the uploads directory directly to avoid security issues
# app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

@app.get("/recordings/{filename}")
async def get_recording(
    filename: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Verify that the file exists
    file_path = os.path.join("uploads", filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Recording not found")
    
    # Find the context sheet that uses this recording
    sheet = db.query(ContextSheet).filter(ContextSheet.recording_filename == filename).first()
    if not sheet:
        raise HTTPException(status_code=404, detail="Recording not associated with any context sheet")
    
    # Check if the user is the creator of the context sheet
    if sheet.created_by != user.id:
        raise HTTPException(status_code=403, detail="You don't have permission to access this recording")
    
    # Determine the media type based on file extension
    media_type = "audio/webm"  # Default
    if filename.endswith(".mp3"):
        media_type = "audio/mpeg"
    elif filename.endswith(".wav"):
        media_type = "audio/wav"
    elif filename.endswith(".ogg"):
        media_type = "audio/ogg"
    
    # Return the file with appropriate headers for CORS
    headers = {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
        "Cache-Control": "public, max-age=3600",
    }
    
    # Allow access only for the creator
    return FileResponse(
        file_path, 
        media_type=media_type,
        filename=filename,
        headers=headers
    )


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=SERVER_HOST, port=SERVER_PORT)
