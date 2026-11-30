def criar_categoria(client, nome="Alimentação", tipo="expense"):
    resposta = client.post(
        "/transactions/categories",
        json={
            "name": nome,
            "type": tipo
        }
    )

    return resposta.json["id"]


def criar_transacao(client, category_id, titulo="Compra no mercado"):
    return client.post(
        "/transactions/",
        json={
            "title": titulo,
            "amount": "150.00",
            "type": "expense",
            "category_id": category_id,
            "date": "2026-11-15",
            "description": "Compra semanal"
        }
    )


def test_criar_transacao(client):
    category_id = criar_categoria(client)

    resposta = criar_transacao(client, category_id)

    assert resposta.status_code == 201
    assert resposta.json["title"] == "Compra no mercado"
    assert resposta.json["amount"] == "150.00"
    assert resposta.json["type"] == "expense"


def test_listar_transacoes(client):
    category_id = criar_categoria(client)
    criar_transacao(client, category_id)

    resposta = client.get("/transactions/")

    assert resposta.status_code == 200
    assert len(resposta.json["transactions"]) == 1
    assert resposta.json["transactions"][0]["title"] == "Compra no mercado"


def test_impedir_transacao_com_valor_invalido(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "-50",
            "type": "expense",
            "category_id": category_id
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_categoria_incompativel(client):
    category_id = criar_categoria(
        client,
        nome="Salário",
        tipo="income"
    )

    resposta = criar_transacao(client, category_id)

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_transacao(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)

    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={
            "title": "Compra atualizada",
            "amount": "200.00"
        }
    )

    assert resposta.status_code == 200
    assert resposta.json["title"] == "Compra atualizada"
    assert resposta.json["amount"] == "200.00"


def test_impedir_edicao_de_transacao_inexistente(client):
    resposta = client.put(
        "/transactions/999",
        json={
            "title": "Compra atualizada"
        }
    )

    assert resposta.status_code == 404


def test_excluir_transacao(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)

    transaction_id = criacao.json["id"]

    resposta = client.delete(
        f"/transactions/{transaction_id}"
    )

    assert resposta.status_code == 200

    consulta = client.get("/transactions/")

    assert consulta.json["transactions"] == []


def test_resumo_financeiro(client):
    categoria_receita = criar_categoria(
        client,
        nome="Salário",
        tipo="income"
    )

    categoria_despesa = criar_categoria(
        client,
        nome="Alimentação",
        tipo="expense"
    )

    client.post(
        "/transactions/",
        json={
            "title": "Salário",
            "amount": "3000.00",
            "type": "income",
            "category_id": categoria_receita
        }
    )

    client.post(
        "/transactions/",
        json={
            "title": "Mercado",
            "amount": "500.00",
            "type": "expense",
            "category_id": categoria_despesa
        }
    )

    resposta = client.get("/transactions/summary")

    assert resposta.status_code == 200
    assert resposta.json["total_income"] == "3000.00"
    assert resposta.json["total_expense"] == "500.00"
    assert resposta.json["balance"] == "2500.00"


def test_impedir_transacao_sem_dados(client):
    resposta = client.post(
        "/transactions/",
        json={}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_titulo_vazio(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "   ",
            "amount": "150.00",
            "type": "expense",
            "category_id": category_id
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_tipo_invalido(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "150.00",
            "type": "invalido",
            "category_id": category_id
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_valor_nao_numerico(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "abc",
            "type": "expense",
            "category_id": category_id
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_valor_zero(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "0",
            "type": "expense",
            "category_id": category_id
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_categoria_invalida(client):
    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "150.00",
            "type": "expense",
            "category_id": "abc"
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_categoria_inexistente(client):
    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "150.00",
            "type": "expense",
            "category_id": 999
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_transacao_com_data_invalida(client):
    category_id = criar_categoria(client)

    resposta = client.post(
        "/transactions/",
        json={
            "title": "Compra",
            "amount": "150.00",
            "type": "expense",
            "category_id": category_id,
            "date": "data-invalida"
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_edicao_com_titulo_vazio(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"title": "   "}
    )

    assert resposta.status_code == 400
    assert resposta.json["error"] == "Título inválido"


def test_impedir_edicao_com_valor_invalido(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"amount": "abc"}
    )

    assert resposta.status_code == 400
    assert resposta.json["error"] == "Valor inválido"


def test_impedir_edicao_com_data_invalida(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"date": "data-invalida"}
    )

    assert resposta.status_code == 400
    assert resposta.json["error"] == "Data inválida"


def test_impedir_edicao_com_tipo_invalido(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"type": "transfer"}
    )

    assert resposta.status_code == 400
    assert resposta.json["error"] == "Tipo inválido"


def test_impedir_edicao_com_categoria_inexistente(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"category_id": 9999}
    )

    assert resposta.status_code == 404
    assert resposta.json["error"] == "Categoria não encontrada"


def test_impedir_edicao_com_categoria_incompativel(client):
    category_id = criar_categoria(client)
    criacao = criar_transacao(client, category_id)
    transaction_id = criacao.json["id"]

    income_category = client.post(
        "/transactions/categories",
        json={"name": "Salário", "type": "income"}
    )

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={"category_id": income_category.json["id"]}
    )

    assert resposta.status_code == 400
    assert resposta.json["error"] == (
        "A categoria não corresponde ao tipo da transação"
    )


def test_edicao_invalida_nao_altera_dados_originais(client):
    category_id = criar_categoria(client)

    criacao = criar_transacao(
        client,
        category_id,
        titulo="Compra no mercado"
    )

    transaction_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/{transaction_id}",
        json={
            "title": "Compra atualizada",
            "category_id": 9999
        }
    )

    assert resposta.status_code == 404

    # Consulta novamente a transação no banco
    consulta = client.get("/transactions/")

    transacao = next(
        item for item in consulta.json["transactions"]
        if item["id"] == transaction_id
    )

    assert transacao["title"] == "Compra no mercado"