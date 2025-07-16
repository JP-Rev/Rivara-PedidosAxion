# Usa la imagen base de NGINX
FROM nginx:stable-alpine

# Borra la configuración por defecto de NGINX
RUN rm /etc/nginx/conf.d/default.conf

# Copia la configuración personalizada
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copia el build generado por React
COPY build/ /usr/share/nginx/html/

# Expone el puerto 80
EXPOSE 80

# Comando por defecto
CMD ["nginx", "-g", "daemon off;"]

