import os
import re
import shutil
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
import requests
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import APIKeyHeader, OAuth2PasswordRequestForm
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import joinedload, relationship, sessionmaker

# Load environment variables
load_dotenv()

SERVER_HOST = os.getenv("SERVER_HOST", "0.0.0.0")
SERVER_PORT = int(os.getenv("SERVER_PORT", "9500"))
DATABASE_NAME = os.getenv("DATABASE_NAME", "archeonotes.db")
POSTGRES_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
ASR_API_URL = os.getenv("ASR_API_URL", "http://0.0.0.0:18040")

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
ACCESS_TOKEN_EXPIRE_MINUTES = 30

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
# oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")
oauth2_scheme = APIKeyHeader(name="Authorization")


# Define Database Models
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    full_name = Column(String)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)


class ContextSheet(Base):
    __tablename__ = "context_sheets"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, index=True)
    description = Column(String)
    context_sheet_type = Column(String)
    recording_filename = Column(String)
    created_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    user = relationship("User")


# Create Tables
Base.metadata.create_all(bind=engine)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:4000", "http://asimov.athenarc.gr:4000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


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
    expire = datetime.now(timezone.utc) + (expires_delta or timedelta(minutes=15))
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def authenticate_user(db, username: str, password: str):
    user = db.query(User).filter(User.username == username).first()
    if not user or not verify_password(password, user.hashed_password):
        return None
    return user


def get_current_user(
    token: str = Depends(oauth2_scheme), db: SessionLocal = Depends(get_db)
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
    full_name: str
    email: str


@app.post("/register")
async def register(user: UserCreate, db: SessionLocal = Depends(get_db)):
    existing_user = db.query(User).filter(User.username == user.username).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already taken")

    email_exists = db.query(User).filter(User.email == user.email).first()
    if email_exists:
        raise HTTPException(status_code=400, detail="Email already registered")

    hashed_password = get_password_hash(user.password)
    new_user = User(
        username=user.username,
        full_name=user.full_name,
        email=user.email,
        hashed_password=hashed_password,
    )
    db.add(new_user)
    db.commit()
    return {"msg": "User registered successfully"}


@app.post("/token")
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(), db: SessionLocal = Depends(get_db)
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
        "token_type": "bearer",
        "user_info": {
            "username": user.username,
            "full_name": user.full_name,
            "email": user.email,
        },
    }


### Context Sheet Endpoints ###


def generate_safe_filename(extension: str) -> str:
    """Generate a safe filename using UUID, removing any non-alphanumeric characters."""
    # Generate UUID and remove hyphens
    safe_uuid = str(uuid.uuid4()).replace("-", "")
    return f"{safe_uuid}.{extension}"


@app.post("/context-sheets/")
async def create_context_sheet(
    title: str = Form(...),
    description: str = Form(...),
    context_sheet_type: str = Form(...),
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
        recording_filename = generate_safe_filename(safe_extension)

        # Create uploads directory if it doesn't exist
        os.makedirs("uploads", exist_ok=True)

        # Save the file
        file_path = os.path.join("uploads", recording_filename)
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(audio.file, buffer)

    # Create and save the context sheet with audio filename in a single call
    new_sheet = ContextSheet(
        title=title,
        description=description,
        created_by=user.id,
        context_sheet_type=context_sheet_type,
        recording_filename=recording_filename,
    )
    db.add(new_sheet)
    db.commit()
    db.refresh(new_sheet)

    return {"msg": "Context sheet created", "id": new_sheet.id}


@app.get("/context-sheets/")
async def get_context_sheets(
    user: User = Depends(get_current_user), db: SessionLocal = Depends(get_db)
):
    sheets = db.query(ContextSheet).filter(ContextSheet.created_by == user.id).all()
    return sheets


@app.get("/context-sheets/{sheet_id}")
async def get_context_sheet(
    sheet_id: int,
    user: User = Depends(get_current_user),
    db: SessionLocal = Depends(get_db),
):
    sheet = (
        db.query(ContextSheet)
        .options(joinedload(ContextSheet.user))
        .filter(ContextSheet.id == sheet_id, ContextSheet.created_by == user.id)
        .first()
    )
    if not sheet:
        raise HTTPException(status_code=404, detail="Context Sheet not found")
    return sheet


@app.delete("/context-sheets/{sheet_id}")
async def delete_context_sheet(
    sheet_id: int,
    user: User = Depends(get_current_user),
    db: SessionLocal = Depends(get_db),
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


### Export Context Sheet ###
@app.get("/export/{sheet_id}")
async def export_context_sheet(
    sheet_id: int,
    user: User = Depends(get_current_user),
    db: SessionLocal = Depends(get_db),
):
    sheet = (
        db.query(ContextSheet)
        .filter(ContextSheet.id == sheet_id, ContextSheet.created_by == user.id)
        .first()
    )
    if not sheet:
        raise HTTPException(status_code=404, detail="Context Sheet not found")

    file_path = f"exports/context_sheet_{sheet_id}.txt"
    os.makedirs("exports", exist_ok=True)

    with open(file_path, "w", encoding="utf-8") as f:
        f.write(
            f"Title: {sheet.title}\nDescription: {sheet.description}\nCreated at: {sheet.created_at}"
        )

    return {"export_path": file_path, "msg": "Context sheet exported successfully"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host=SERVER_HOST, port=SERVER_PORT)
