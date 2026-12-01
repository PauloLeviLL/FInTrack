import os

from flask import Flask, render_template
from app.extensions import db


def create_app(test_config=None):
    app = Flask(__name__, instance_relative_config=True)

    app.config["SECRET_KEY"] = os.environ.get(
        "SECRET_KEY",
        "chave-desenvolvimento"
    )

    database_url = os.environ.get("DATABASE_URL")

    if database_url:
        if database_url.startswith("postgres://"):
            database_url = database_url.replace(
                "postgres://",
                "postgresql+psycopg://",
                1
            )
        elif database_url.startswith("postgresql://"):
            database_url = database_url.replace(
                "postgresql://",
                "postgresql+psycopg://",
                1
            )

    app.config["SQLALCHEMY_DATABASE_URI"] = (
        database_url or "sqlite:///fintrack.db"
    )
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    if test_config is not None:
        app.config.update(test_config)

    os.makedirs(app.instance_path, exist_ok=True)
    db.init_app(app)

    from app.models import Category, Transaction
    from app.routes.transactions import transactions_bp
    from app.routes.reports import reports_bp

    app.register_blueprint(transactions_bp)
    app.register_blueprint(reports_bp)

    @app.route("/")
    def home():
        return render_template("index.html")

    return app