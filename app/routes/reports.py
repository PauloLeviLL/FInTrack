from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from flask import Blueprint, jsonify, render_template, request

from app.extensions import db
from app.models import Transaction


reports_bp = Blueprint(
    "reports",
    __name__,
    url_prefix="/reports"
)

CENT = Decimal("0.01")
ZERO = Decimal("0.00")


def to_money(value):
    """Arredonda um valor monetário para duas casas decimais."""
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def to_json_number(value):
    """Converte Decimal para um número compatível com JSON."""
    return float(to_money(value))


def add_months(year, month, amount):
    """Retorna ano e mês após adicionar uma quantidade de meses."""
    total = year * 12 + (month - 1) + amount
    return total // 12, total % 12 + 1


def month_key(year, month):
    """Cria uma chave comparável no formato AAAA-MM."""
    return year * 12 + month - 1


def generate_months(start_year, start_month, end_year, end_month):
    """Gera todos os meses entre duas datas, inclusive."""
    start = month_key(start_year, start_month)
    end = month_key(end_year, end_month)

    return [
        add_months(start_year, start_month, index)
        for index in range(end - start + 1)
    ]


@reports_bp.route("/", methods=["GET"])
def reports_page():
    return render_template("reports.html")


@reports_bp.route("/data", methods=["GET"])
def reports_data():
    today = date.today()

    year = request.args.get("year", type=int)
    month = request.args.get("month", type=int)
    period = request.args.get("period", default="12M", type=str).upper()

    allowed_periods = {"3M", "6M", "12M", "YTD", "ALL"}

    if period not in allowed_periods:
        return jsonify({"error": "Período inválido."}), 400

    if year is not None and not 1 <= year <= 9999:
        return jsonify({"error": "Ano inválido."}), 400

    if month is not None:
        if not 1 <= month <= 12:
            return jsonify({"error": "Mês inválido."}), 400

        if year is None:
            return jsonify({
                "error": "Informe o ano ao selecionar um mês."
            }), 400

    # Busca todas as transações para permitir o cálculo
    # correto do saldo acumulado histórico.
    all_transactions = (
        Transaction.query
        .order_by(Transaction.date.asc(), Transaction.id.asc())
        .all()
    )

    # Define o intervalo que será exibido.
    if month is not None:
        start_year = end_year = year
        start_month = end_month = month

    elif year is not None:
        # Selecionar um ano significa visualizar o ano inteiro.
        start_year = end_year = year
        start_month = 1
        end_month = 12

    elif period == "ALL":
        if all_transactions:
            first_date = all_transactions[0].date
            last_date = max(today, all_transactions[-1].date)

            start_year = first_date.year
            start_month = first_date.month
            end_year = last_date.year
            end_month = last_date.month
        else:
            start_year = start_month = None
            end_year = end_month = None

    else:
        if period == "3M":
            months_back = 2
        elif period == "6M":
            months_back = 5
        elif period == "12M":
            months_back = 11
        else:
            months_back = today.month - 1

        start_year, start_month = add_months(
            today.year,
            today.month,
            -months_back
        )

        end_year = today.year
        end_month = today.month

    # Agrupa todo o histórico por mês.
    historical_months = {}

    # Agrupa despesas por categoria no período selecionado.
    category_totals = {}

    for tx in all_transactions:
        key = (tx.date.year, tx.date.month)

        if key not in historical_months:
            historical_months[key] = {
                "income": ZERO,
                "expense": ZERO
            }

        amount = Decimal(str(tx.amount))

        if tx.type == "income":
            historical_months[key]["income"] += amount
        else:
            historical_months[key]["expense"] += amount

            # O ranking considera somente as despesas
            # que pertencem ao intervalo selecionado.
            if (
                start_year is not None
                and (start_year, start_month)
                <= key
                <= (end_year, end_month)
            ):
                category_id = tx.category_id or 0
                category_name = (
                    tx.category.name if tx.category else "Geral"
                )

                if category_id not in category_totals:
                    category_totals[category_id] = {
                        "category_id": category_id,
                        "name": category_name,
                        "total": ZERO
                    }

                category_totals[category_id]["total"] += amount

    monthly_series = []
    total_income = ZERO
    total_expense = ZERO

    # O acumulado começa com todo o saldo anterior
    # ao primeiro mês que será exibido.
    cumulative = ZERO

    if start_year is not None:
        for key, values in historical_months.items():
            if key < (start_year, start_month):
                cumulative += values["income"] - values["expense"]

        selected_months = generate_months(
            start_year,
            start_month,
            end_year,
            end_month
        )

        for current_year, current_month in selected_months:
            values = historical_months.get(
                (current_year, current_month),
                {"income": ZERO, "expense": ZERO}
            )

            income = values["income"]
            expense = values["expense"]
            net = income - expense

            total_income += income
            total_expense += expense
            cumulative += net

            monthly_series.append({
                "period": f"{current_year:04d}-{current_month:02d}",
                "income": to_json_number(income),
                "expense": to_json_number(expense),
                "net": to_json_number(net),
                "cumulative": to_json_number(cumulative)
            })

    # Ranking de categorias.
    ranking = sorted(
        category_totals.values(),
        key=lambda item: item["total"],
        reverse=True
    )

    for item in ranking:
        item["total"] = to_json_number(item["total"])

        item["percentage"] = round(
            (
                Decimal(str(item["total"]))
                / total_expense * 100
            ),
            1
        ) if total_expense > ZERO else 0.0

    # Média considera todos os meses do intervalo,
    # inclusive aqueles sem movimentações.
    month_count = max(len(monthly_series), 1)

    net_result = total_income - total_expense

    avg_income = total_income / month_count
    avg_expense = total_expense / month_count

    margin = (
        net_result / total_income * 100
        if total_income > ZERO
        else ZERO
    )

    # Anos e meses disponíveis para os filtros.
    available_years = sorted(
        {tx.date.year for tx in all_transactions},
        reverse=True
    )

    available_months = sorted(
        {
            tx.date.strftime("%Y-%m")
            for tx in all_transactions
        },
        reverse=True
    )

    return jsonify({
        "summary": {
            "total_income": to_json_number(total_income),
            "total_expense": to_json_number(total_expense),
            "net_result": to_json_number(net_result),
            "cumulative_balance": to_json_number(cumulative),
            "avg_income": to_json_number(avg_income),
            "avg_expense": to_json_number(avg_expense),
            "margin": round(float(margin), 1)
        },
        "monthly_series": monthly_series,
        "category_ranking": ranking,
        "filters": {
            "available_years": available_years,
            "available_months": available_months
        }
    }), 200
