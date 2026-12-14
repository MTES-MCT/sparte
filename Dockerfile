FROM python:3.14

LABEL maintainer="swann.bouviermuller@gmail.com"
LABEL vendor="Innov & Code"

# Setup GDAL
RUN apt update
RUN apt install -y --no-install-recommends binutils libproj-dev gdal-bin libgdal-dev

# upgrade pip
RUN pip install --only-binary :all: pip==26.3.1
RUN pip install --only-binary :all: debugpy==1.8.22 -t /tmp
RUN pip install --only-binary :all: pipenv==2026.10.5

RUN mkdir -p /app

# install project dependencies
# copy only pipfile to leverage docker cache
COPY Pipfile.lock Pipfile /app/
WORKDIR /app
RUN pipenv install --dev --deploy --system --ignore-pipfile

EXPOSE 8080

# usless, binding mount local folder in docker-compose
# COPY . /app

CMD [ "python", "manage.py", "runserver", "0.0.0.0:8000" ]
