def criar_categoria(client, nome, tipo):
    resposta = client.post(
        "/transactions/categories",
        json={
            "name": nome,
            "type": tipo
        }
    )

    return resposta.json["id"]


def criar_transacao(client, titulo, valor, tipo, categoria_id, data):
    return client.post(
        "/transactions/",
        json={
            "title": titulo,
            "amount": valor,
            "type": tipo,
            "category_id": categoria_id,
            "date": data
        }
    )


def test_filtrar_transacoes_por_tipo(client):
    receita = criar_categoria(client, "Salário", "income")
    despesa = criar_categoria(client, "Mercado", "expense")

    criar_transacao(
        client, "Salário mensal", "3000.00",
        "income", receita, "2026-11-05"
    )

    criar_transacao(
        client, "Compras", "200.00",
        "expense", despesa, "2026-11-10"
    )

    resposta = client.get("/transactions/?type=income")

    assert resposta.status_code == 200
    assert len(resposta.json["transactions"]) == 1
    assert resposta.json["transactions"][0]["type"] == "income"


def test_filtrar_transacoes_por_categoria(client):
    categoria1 = criar_categoria(client, "Mercado", "expense")
    categoria2 = criar_categoria(client, "Transporte", "expense")

    criar_transacao(
        client, "Compras", "200.00",
        "expense", categoria1, "2026-11-05"
    )

    criar_transacao(
        client, "Ônibus", "50.00",
        "expense", categoria2, "2026-11-06"
    )

    resposta = client.get(
        f"/transactions/?category_id={categoria1}"
    )

    assert resposta.status_code == 200
    assert len(resposta.json["transactions"]) == 1
    assert resposta.json["transactions"][0]["category_id"] == categoria1


def test_filtrar_transacoes_por_mes_e_ano(client):
    categoria = criar_categoria(client, "Mercado", "expense")

    criar_transacao(
        client, "Compra de novembro", "100.00",
        "expense", categoria, "2026-11-05"
    )

    criar_transacao(
        client, "Compra de outubro", "80.00",
        "expense", categoria, "2026-10-05"
    )

    resposta = client.get(
        "/transactions/?month=11&year=2026"
    )

    assert resposta.status_code == 200
    assert len(resposta.json["transactions"]) == 1
    assert resposta.json["transactions"][0]["title"] == "Compra de novembro"


def test_rejeitar_filtro_com_mes_invalido(client):
    resposta = client.get(
        "/transactions/?month=15&year=2026"
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_despesas_agrupadas_por_categoria(client):
    mercado = criar_categoria(client, "Mercado", "expense")
    transporte = criar_categoria(client, "Transporte", "expense")

    criar_transacao(
        client, "Compra 1", "100.00",
        "expense", mercado, "2026-11-05"
    )

    criar_transacao(
        client, "Compra 2", "50.00",
        "expense", mercado, "2026-11-10"
    )

    criar_transacao(
        client, "Ônibus", "30.00",
        "expense", transporte, "2026-11-12"
    )

    resposta = client.get("/transactions/expenses-by-category")

    assert resposta.status_code == 200

    despesas = resposta.json["expenses_by_category"]

    totais = {
        item["category"]: item["total"]
        for item in despesas
    }

    assert totais["Mercado"] == "150.00"
    assert totais["Transporte"] == "30.00"


def test_despesas_por_categoria_filtradas_por_mes(client):
    mercado = criar_categoria(client, "Mercado", "expense")

    criar_transacao(
        client, "Compra novembro", "100.00",
        "expense", mercado, "2026-11-05"
    )

    criar_transacao(
        client, "Compra outubro", "80.00",
        "expense", mercado, "2026-10-05"
    )

    resposta = client.get(
        "/transactions/expenses-by-category?month=11&year=2026"
    )

    assert resposta.status_code == 200

    despesas = resposta.json["expenses_by_category"]

    assert len(despesas) == 1
    assert despesas[0]["category"] == "Mercado"
    assert despesas[0]["total"] == "100.00"


def test_listar_transacoes_com_tipo_invalido(client):
    resposta = client.get("/transactions/?type=transfer")

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_listar_transacoes_com_id_categoria_invalido(client):
    resposta = client.get("/transactions/?category_id=abc")

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_listar_transacoes_com_categoria_inexistente(client):
    resposta = client.get("/transactions/?category_id=999")

    assert resposta.status_code == 404
    assert "error" in resposta.json


def test_listar_transacoes_com_mes_invalido(client):
    resposta = client.get("/transactions/?month=13")

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_listar_transacoes_com_ano_invalido(client):
    resposta = client.get("/transactions/?year=1800")

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_resumo_mensal_sem_transacoes(client):
    resposta = client.get(
        "/transactions/monthly-summary?month=11&year=2026"
    )

    assert resposta.status_code == 200
    assert resposta.json["total_income"] == "0.00"
    assert resposta.json["total_expense"] == "0.00"
    assert resposta.json["balance"] == "0.00"
    assert resposta.json["previous_balance"] == "0.00"
    assert resposta.json["balance_change"] is None


def test_resumo_mensal_com_transacoes(client):
    income_category = client.post(
        "/transactions/categories",
        json={"name": "Salário", "type": "income"}
    ).json["id"]

    expense_category = client.post(
        "/transactions/categories",
        json={"name": "Alimentação", "type": "expense"}
    ).json["id"]

    client.post(
        "/transactions/",
        json={
            "title": "Salário",
            "amount": "3000.00",
            "type": "income",
            "category_id": income_category,
            "date": "2026-10-10"
        }
    )

    client.post(
        "/transactions/",
        json={
            "title": "Salário",
            "amount": "4000.00",
            "type": "income",
            "category_id": income_category,
            "date": "2026-11-10"
        }
    )

    client.post(
        "/transactions/",
        json={
            "title": "Mercado",
            "amount": "1000.00",
            "type": "expense",
            "category_id": expense_category,
            "date": "2026-11-15"
        }
    )

    resposta = client.get(
        "/transactions/monthly-summary?month=11&year=2026"
    )

    assert resposta.status_code == 200
    assert resposta.json["total_income"] == "4000.00"
    assert resposta.json["total_expense"] == "1000.00"
    assert resposta.json["balance"] == "3000.00"
    assert resposta.json["previous_balance"] == "3000.00"
    assert resposta.json["balance_change"] == "0.00"


def test_resumo_mensal_com_mes_invalido(client):
    resposta = client.get(
        "/transactions/monthly-summary?month=13&year=2026"
    )

    assert resposta.status_code == 400


def test_resumo_mensal_com_ano_invalido(client):
    resposta = client.get(
        "/transactions/monthly-summary?month=11&year=2200"
    )

    assert resposta.status_code == 400


def test_resumo_mensal_comparacao_entre_janeiro_e_dezembro(client):
    income_category = client.post(
        "/transactions/categories",
        json={"name": "Salário", "type": "income"}
    ).json["id"]

    client.post(
        "/transactions/",
        json={
            "title": "Salário anterior",
            "amount": "2000.00",
            "type": "income",
            "category_id": income_category,
            "date": "2025-12-15"
        }
    )

    client.post(
        "/transactions/",
        json={
            "title": "Salário atual",
            "amount": "3000.00",
            "type": "income",
            "category_id": income_category,
            "date": "2026-01-15"
        }
    )

    resposta = client.get(
        "/transactions/monthly-summary?month=1&year=2026"
    )

    assert resposta.status_code == 200
    assert resposta.json["total_income"] == "3000.00"
    assert resposta.json["previous_balance"] == "2000.00"
    assert resposta.json["balance_change"] == "50.00"