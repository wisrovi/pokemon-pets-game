FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive
ENV DISPLAY=:1

RUN apt-get update && apt-get install -y --no-install-recommends \
    xfce4 xfce4-terminal mousepad \
    picom xvfb x11vnc novnc websockify \
    libgl1-mesa-dri libgl1-mesa-glx libx11-6 libxcursor1 libxrandr2 \
    libxinerama1 libxi6 libxxf86vm1 libasound2 \
    curl ca-certificates iproute2 net-tools \
    && rm -rf /var/lib/apt/lists/*

RUN mkdir -p /opt/wpokemon /root/.config/xfce4/xfconf/xfce-perchannel-xml

COPY start.sh /opt/wpokemon/start.sh
RUN chmod +x /opt/wpokemon/start.sh

EXPOSE 6085 47851 47850/udp

CMD ["/opt/wpokemon/start.sh"]
