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
├── docker-compose.yml                 # Multi-container configuration
├── scripts/
│   ├── ssl-setup-containerized.sh     # Containerized SSL automation (recommended)
│   ├── ssl-setup.sh                   # Manual certificate management
│   └── check-ports.sh                 # Port availability checker with smart suggestions
├── frontend/
│   ├── Dockerfile                     # Multi-stage React build
│   ├── nginx.conf / nginx-ssl.conf    # Web server configurations
│   └── app/                           # React application
└── backend/
    ├── Dockerfile                     # Python/FastAPI container
    ├── server.py                      # Main application
    └── requirements.txt               # Python dependencies
```