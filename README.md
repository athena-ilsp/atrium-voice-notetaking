# **ATRIUM Voice Notetaking App**: Voice-Assisted Context Sheet Recorder

## **Overview**

The ATRIUM Voice Notetaking App is a responsive web application designed to support archaeologists in recording context sheets in the field. It uses Automatic Speech Recognition (ASR) to transcribe spoken observations into structured context sheet fields, helping reduce the time and effort required for paper-based recording in field conditions.

The app currently supports the key context sheet fields:

- **Context number**
- **Description**
- **Interpretation**

After submission, the app automatically saves both the completed form and the associated audio recording. It also extracts Named Entity Recognition (NER) annotations from the description and interpretation fields to improve the findability and review of archaeological information.

---

## **Features**

- 🏗 **Responsive Web App** – Designed for use on desktop/laptop and mobile devices.
- 🎙 **Voice-Assisted Input** – Record context sheet information using your device’s microphone.
- 📝 **Structured Context Sheets** – Fill in context number, description, and interpretation fields.
- ⌨️ **Manual Editing** – Type corrections at any time during or after transcription.
- 🗣 **Voice Commands** – Navigate the form hands-free using supported spoken commands.
- 🧠 **NER Annotation Integration** – Automatically extracts archaeological entities from description and interpretation text.
- 🔊 **Audio Recording Support** – Saves the original recording with each context sheet.
- 📤 **CSV Export** – Export all records, selected records, or individual sheets as `.csv` files compatible with ADS workflows.

---

## **How It Works**

### **1. Results Screen**

After logging in, users are directed to the **Results** screen. This screen displays all existing context sheets in a table.

The table includes an **Annotated** column, indicating whether NER annotations have been automatically extracted for each sheet.

From the Results screen, users can:

- View existing context sheets
- Select a record to review or edit it
- Create a new context sheet
- Export (specific or all) records as `.csv`
  
---

## **Creating a New Context Sheet**

To create a new context sheet:

1. Select **New Sheet** from the Results screen.
2. Select the **microphone icon**.
3. Grant microphone permissions (if needed) when prompted by the browser.
4. Wait for the microphone icon to turn green.
5. Speak clearly and steadily into the device microphone.
6. Select the microphone icon again when finished.

When a specific input field is focused, the transcription will appear in that field after a short delay caused by real-time transcription processing.

Users can also type directly into any field to make corrections during or after transcription.

---

## **Voice Commands**

The app supports basic voice commands for hands-free form navigation:

| Voice command | Action |
|---|---|
| `"next input"` | Move to the next input field |
| `"previous input"` | Move to the previous input field |
| `"clear input"` | Clear the current input field |
| `"submit form"` or `"submit input"` | Submit the form |

Voice commands can be useful in field conditions, but they may not always be 100% reliable.

---

## **Submitting a Context Sheet**

Once the form is submitted:

1. The completed context sheet is saved automatically.
2. The associated audio file is saved automatically.
3. NER annotations are extracted from the description and interpretation fields.
4. The user is redirected to the Results screen.
5. A confirmation message appears to indicate successful submission.

---

## **Reviewing and Editing Context Sheets**

Users can open any existing context sheet by selecting it from the Results screen and update any of the three field (Context number, Description, Interpretation). 

Each context sheet also includes an **Annotations** section. This section displays automatically extracted NER entities from the description and interpretation text. These annotations may include archaeological categories such as Artefact types and Time periods, Species. Annotations are read-only and are automatically re-extracted whenever the description or interpretation is updated.

<img width="708" height="767" alt="Example of annotated context sheet form" src="https://github.com/user-attachments/assets/2efb5309-1196-4c43-b888-77b8ae9c12af" />

Each context sheet also includes:

- An audio player for replaying the original recording
- A download button for saving the audio file
- Options to update, delete, or export the sheet individually as a `.csv` file

---

## **Exporting Data**

The app supports CSV export from both the Results screen and individual context sheet views.

Users can export:

- All records
- Selected records
- A single context sheet

The exported `.csv` file includes:

- Context number
- Description
- Interpretation
- Annotated description
- Annotated interpretation

The export format is intended to support ADS-compatible workflows.

---

## **Navigation**

To return to the Results screen at any time, select the app logo in the top-left corner.

---

## **Notes for Field Testing**

- You can speak in more detail than you would usually write on a paper context sheet.
- Microphone permissions must be enabled in the browser.
- Voice commands are helpful but may occasionally be misrecognized.
  
---

## **Deployment**

### **Quick Start**
Use the interactive setup script for easy deployment:

```bash
./setup.sh
```

The script will guide you through:
- Domain configuration (use `localhost` for local development)
- SSL/TLS setup with **containerized Let's Encrypt** (recommended for production)
- Port and database configurations

### **SSL/HTTPS Setup**
The application uses a **fully containerized SSL approach** for production deployments:

✅ **Benefits:**
- No host dependencies (no need to install certbot)
- No root/sudo access required
- Automatic certificate renewal via dedicated container
- Cloud-friendly and container-native
- Zero-downtime certificate management

```bash
# Containerized SSL setup (recommended)
./scripts/ssl-setup-containerized.sh -d yourdomain.com -e your@email.com

# Manual certificate management (if you have existing certificates)
sudo ./scripts/ssl-setup.sh -d yourdomain.com -e your@email.com

# Check port availability and get suggestions for conflicts
./scripts/check-ports.sh
```

### **Container Architecture**
- **Frontend (nginx)**: Serves React app and handles SSL termination
- **Backend (Python/FastAPI)**: Provides API endpoints  
- **Database (PostgreSQL)**: Stores application data
- **Certbot (optional)**: Manages SSL certificates automatically

For detailed deployment instructions, see [DEPLOYMENT.md](DEPLOYMENT.md).

---

## **Project Structure**

```bash
voice-note-taking-app/
├── setup.sh                           # Interactive setup script
├── backup-restore.sh                  # Database and file backup/restore utility
├── docker-compose.yml                 # Multi-container configuration
├── .env                               # Environment configuration
├── scripts/
│   ├── ssl-setup-containerized.sh     # Containerized SSL automation (recommended)
│   ├── ssl-setup.sh                   # Manual certificate management
│   ├── check-ports.sh                 # Port availability checker with smart suggestions
│   └── port-helper.sh                 # Port conflict resolution helper
├── frontend/
│   ├── Dockerfile                     # Multi-stage React build
│   ├── nginx.conf / nginx-ssl.conf    # Web server configurations
│   └── app/                           # React application
└── backend/
    ├── Dockerfile                     # Python/FastAPI container
    ├── server.py                      # Main application
    ├── requirements.txt               # Python dependencies
    └── migrations/                    # Database migration scripts
```

---

## **Backup & Restore**

The `backup-restore.sh` script handles complete backups of the PostgreSQL database and uploaded audio files, and can restore them on the same or a different server.

### **Creating a Backup**

```bash
# Timestamped backup (recommended for routine backups)
./backup-restore.sh backup

# Named backup (recommended before upgrades or migrations)
./backup-restore.sh backup before-upgrade
```

Each backup creates up to two artefacts inside the `./backups/` directory:

| File | Contents |
|------|----------|
| `db_backup_<name>.sql` | Full PostgreSQL dump |
| `files_backup_<name>.tar.gz` | Uploaded audio files (`./uploads/`) |

> **Note:** The database containers must be running when you take a backup. The script will start them automatically if they are not. Audio files are on the host filesystem and are always accessible.

### **Listing Available Backups**

```bash
./backup-restore.sh list
```

This shows all stored backups with their sizes and creation timestamps.

### **Restoring from a Backup**

```bash
# Restore using a timestamped backup
./backup-restore.sh restore 20240501_143000

# Restore using a named backup
./backup-restore.sh restore before-upgrade
```

The restore operation will:
1. Prompt for confirmation before overwriting existing data.
2. Drop and recreate the `archeonotes` database.
3. Import the SQL dump.
4. Unpack the audio files back into `backend/uploads/`.
5. Restart all containers automatically.

### **Cleaning Up Old Backups**

```bash
# Delete backups older than 30 days
./backup-restore.sh cleanup
```

### **Manual Backup (without the script)**

Audio files are stored in `./uploads/` at the project root (bind-mounted into the container at `/app/uploads`), so standard file tools work directly.

```bash
# --- Database ---

# Backup
docker compose exec -T db pg_dump -U archeonotes -d archeonotes > manual_backup.sql

# Restore
docker compose exec -T db psql -U archeonotes -d postgres -c "DROP DATABASE IF EXISTS archeonotes;"
docker compose exec -T db psql -U archeonotes -d postgres -c "CREATE DATABASE archeonotes;"
docker compose exec -T db psql -U archeonotes -d archeonotes < manual_backup.sql

# --- Audio files ---

# Backup
tar -czf audio_backup.tar.gz -C . uploads/

# Restore
rm -rf ./uploads
tar -xzf audio_backup.tar.gz -C .
```

### **Backup Best Practices**

- Always create a named backup **before upgrades or configuration changes**.
- Copy important backups to off-site storage (e.g. AWS S3, a remote NAS) — the `./backups/` directory is local to the server.
- Run `./backup-restore.sh cleanup` periodically to avoid filling up disk space.
- Test a restore in a staging environment before relying on a backup in production.
