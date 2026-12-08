# ============================================================
# Multi-stage Dockerfile para Pasaporte de Viajes API (.NET 10)
# Uso desde pasaporte-viajes-colombia/backend:
#   docker build -t pasaporte-viajes-api .
#   docker run -p 8080:8080 -e ConnectionStrings__DefaultConnection="..." -e Jwt__Key="..." pasaporte-viajes-api
# ============================================================

# 1) Compilación y publicación
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ColombiaTravel.sln ./
COPY ColombiaTravel.Api/ColombiaTravel.Api.csproj ColombiaTravel.Api/
RUN dotnet restore ColombiaTravel.Api/ColombiaTravel.Api.csproj

COPY ColombiaTravel.Api/ ColombiaTravel.Api/
WORKDIR /src/ColombiaTravel.Api
RUN dotnet publish ColombiaTravel.Api.csproj -c Release -o /app/publish --no-restore

# 2) Imagen liviana de ejecución (usuario no-root)
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

ENV ASPNETCORE_URLS=http://+:8080 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_EnableDiagnostics=0

COPY --from=build /app/publish ./

# Garantizamos permisos de escritura si se usa almacenamiento local /uploads
RUN mkdir -p /app/uploads && chown -R $APP_UID:$APP_UID /app
USER $APP_UID

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/health || exit 1

ENTRYPOINT ["dotnet", "ColombiaTravel.Api.dll"]
