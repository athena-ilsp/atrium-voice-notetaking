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

## Project structure

```bash
/archeonotes-project
│── .env
│── docker-compose.yml
│── /backend
│   │── main.py
│   │── requirements.txt
│   │── Dockerfile
│   │── (other FastAPI-related files)
│── /frontend
│   │── (React files)
```