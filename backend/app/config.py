from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Строка подключения берётся из переменной окружения DATABASE_URL.
    database_url: str


settings = Settings()
