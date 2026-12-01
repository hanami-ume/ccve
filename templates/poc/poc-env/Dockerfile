# Web app (domestic CMS/OA/…): start from the local env image and install the release.
#   FROM ccnvd-web:lnmp
# Binary/firmware/middleware: start from a distro and install the official package.
#   FROM <distro>:<release>
FROM ccnvd-web:lnmp

# Install the OFFICIAL release artifact (官方源/官网安装包/官方镜像/固件) — do not rebuild from source.
# COPY / RUN ... install <product> <version>

COPY target-init.sh /usr/local/bin/target-init.sh
RUN chmod +x /usr/local/bin/target-init.sh

EXPOSE <port>
CMD ["/usr/local/bin/target-init.sh"]
