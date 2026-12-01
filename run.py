import os

from app import create_app
from app.extensions import db
from app.models import Category, Transaction

app = create_app()


if __name__ == "__main__":
    with app.app_context():
        db.create_all()

    debug_mode = os.environ.get("FLASK_DEBUG", "false").lower() == "true"

    app.run(debug=debug_mode)