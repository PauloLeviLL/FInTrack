def test_listar_categorias_vazio(client):
    resposta = client.get("/transactions/categories")

    assert resposta.status_code == 200
    assert resposta.json["categories"] == []


def test_criar_categoria(client):
    resposta = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    assert resposta.status_code == 201
    assert resposta.json["name"] == "Alimentação"
    assert resposta.json["type"] == "expense"
    assert "id" in resposta.json


def test_criar_categoria_com_tipo_invalido(client):
    resposta = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "invalido"
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_criar_categoria_sem_nome(client):
    resposta = client.post(
        "/transactions/categories",
        json={
            "type": "expense"
        }
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_categoria(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={
            "name": "Mercado"
        }
    )

    assert resposta.status_code == 200
    assert resposta.json["name"] == "Mercado"


def test_excluir_categoria(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Lazer",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.delete(
        f"/transactions/categories/{category_id}"
    )

    assert resposta.status_code == 200

    consulta = client.get("/transactions/categories")

    assert consulta.json["categories"] == []


def test_impedir_exclusao_de_categoria_com_transacao(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Salário",
            "type": "income"
        }
    )

    category_id = criacao.json["id"]

    client.post(
        "/transactions/",
        json={
            "title": "Salário mensal",
            "amount": "2500.00",
            "type": "income",
            "category_id": category_id
        }
    )

    resposta = client.delete(
        f"/transactions/categories/{category_id}"
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_categoria_inexistente(client):
    resposta = client.put(
        "/transactions/categories/999",
        json={"name": "Mercado"}
    )

    assert resposta.status_code == 404
    assert "error" in resposta.json


def test_editar_categoria_sem_dados(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_categoria_com_nome_invalido(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"name": "   "}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_categoria_com_tipo_invalido(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"type": "invalido"}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_impedir_alteracao_de_tipo_com_transacao(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Salário",
            "type": "income"
        }
    )

    category_id = criacao.json["id"]

    client.post(
        "/transactions/",
        json={
            "title": "Salário mensal",
            "amount": "2500.00",
            "type": "income",
            "category_id": category_id
        }
    )

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"type": "expense"}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_listar_categorias_com_registros(client):
    client.post(
        "/transactions/categories",
        json={"name": "Alimentação", "type": "expense"}
    )

    client.post(
        "/transactions/categories",
        json={"name": "Salário", "type": "income"}
    )

    resposta = client.get("/transactions/categories")

    assert resposta.status_code == 200
    assert len(resposta.json["categories"]) == 2


def test_alterar_tipo_de_categoria_sem_transacoes(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"type": "income"}
    )

    assert resposta.status_code == 200
    assert resposta.json["type"] == "income"


def test_excluir_categoria_inexistente(client):
    resposta = client.delete("/transactions/categories/999")

    assert resposta.status_code == 404
    assert "error" in resposta.json


def test_editar_categoria_sem_nome_no_corpo(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"name": None}
    )

    assert resposta.status_code == 400
    assert "error" in resposta.json


def test_editar_categoria_com_nome_com_espacos(client):
    criacao = client.post(
        "/transactions/categories",
        json={
            "name": "Alimentação",
            "type": "expense"
        }
    )

    category_id = criacao.json["id"]

    resposta = client.put(
        f"/transactions/categories/{category_id}",
        json={"name": "  Mercado  "}
    )

    assert resposta.status_code == 200
    assert resposta.json["name"] == "Mercado"