# Serveur de démo officiel TRUMPF, épinglé sur un commit de TRUMPF-IoT/OpcUaMachineTools.
FROM python:3.14.8-slim-bookworm

ARG TRUMPF_COMMIT=2697b6c8a459367764aff3d076f48d26ec228f12

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

WORKDIR /opt/trumpf-sim
RUN python -c "import urllib.request; urllib.request.urlretrieve('https://codeload.github.com/TRUMPF-IoT/OpcUaMachineTools/tar.gz/${TRUMPF_COMMIT}', '/tmp/trumpf.tar.gz')" \
    && tar -xzf /tmp/trumpf.tar.gz --strip-components=3 "OpcUaMachineTools-${TRUMPF_COMMIT}/MachineDemoServer/Python" \
    && rm /tmp/trumpf.tar.gz

# La config d'origine écoute sur 127.0.0.1 : on la réécrit pour écouter sur toutes les interfaces.
CMD printf '<configuration><endpoint url="opc.tcp://0.0.0.0:50000"/><execution sourceFileName="%s" playSpeedFactor="%s"/></configuration>' "$SIM_RECORD_FILE" "$SIM_PLAY_SPEED_FACTOR" > ReplayConfiguration.xml \
    && exec python -u PythonMachineDemoServer.py
