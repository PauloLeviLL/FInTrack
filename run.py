import os

from app import create_app
from app.extensions import db
from app.models import Category, Transaction

app = create_app()

# Garante que as tabelas existam no banco configurado
with app.app_context():
    db.create_all()


if __name__ == "__main__":
    debug_mode = os.environ.get(
        "FLASK_DEBUG", "false"
    ).lower() == "true"

    app.run(debug=debug_mode)