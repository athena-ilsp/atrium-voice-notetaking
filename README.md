# **ArcheoNotes** – Voice-Activated Context Sheet Recorder

## **Overview**
ArcheoNotes is a responsive app designed for archaeologists in the field to record context sheets using voice input. The app leverages Automatic Speech Recognition (ASR; streaming or offline) to transcribe dictated notes into structured forms, improving efficiency and accessibility in field documentation.

The long-term goal is to make ArcheoNotes open-source, allowing researchers to deploy it independently.

### **Features**
- 🏗 **Responsive Web App** – Works on tablets and desktops.
- 🎙 **Voice-Activated Input** – Record field notes hands-free.
- 📝 **Pre-filled & Customizable Context Sheets** – Start with default templates or modify as needed.
- ⏳ **ASR** – Support for **batch** or **streaming** transcription.
- 🗂 **Export & Archive Integration** – Save transcriptions and optionally audio files to repositories like [ADS](https://archaeologydataservice.ac.uk/) & store the metadata in [Ariadne](https://portal.ariadne-infrastructure.eu/).

---

## **How It Works**

### **Recording & Transcription**
1. Start a recording session via voice command or touch input.
2. Dictate your observations, specifying the context sheet (e.g., "Start Context Sheet 105").
3. The app transcribes and organizes data into the respective fields.

### **Review & Edit**
- Users can manually adjust text before finalizing entries.
- Supports **back-and-forth interactions** for clarification.

### **Export & Storage**
- Save context sheets as **.pdf, JSON, or CSV**.
- Export in a format supported by **ADS/Ariadne**, optionally with audio files.
- Potential integration with **AIR (Archaeological Interactive Report)**.

---

## **Planned Features**
🔹 AI-enhanced **dialog-based** voice input (like AI4EDU).  
🔹 Ability to **modify questions dynamically** during dictation.  
🔹 **Exporting to structured reports** for post-processing.  
🔹 Compliance with **GDPR and regional data retention policies** (e.g., Swedish universities: 10-year audio storage).  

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