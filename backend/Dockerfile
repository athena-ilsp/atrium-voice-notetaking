FROM python:3.11

# Set the working directory
WORKDIR /app

# Copy the backend directory contents into the container at /app
COPY . /app/

RUN pip install --no-cache-dir --upgrade pip
RUN pip install --no-cache-dir -r requirements.txt

EXPOSE ${SERVER_PORT:-9500}

# Command to run the FastAPI app
CMD ["sh", "-c", "uvicorn server:app --host ${SERVER_HOST:-0.0.0.0} --port ${SERVER_PORT:-9500}"]
