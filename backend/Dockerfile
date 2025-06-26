FROM python:3.11

# Install ffmpeg for audio conversion and dos2unix for line ending fixes
RUN apt-get update && apt-get install -y ffmpeg dos2unix && rm -rf /var/lib/apt/lists/*

# Set the working directory
WORKDIR /app

# Copy the backend directory contents into the container at /app
COPY . /app/

RUN pip install --no-cache-dir --upgrade pip
RUN pip install --no-cache-dir -r requirements.txt

EXPOSE ${SERVER_PORT:-9500}
