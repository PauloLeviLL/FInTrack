# FinTrack — Gerenciador Financeiro Pessoal

O **FinTrack** é uma aplicação web de gerenciamento financeiro pessoal desenvolvida para organizar receitas e despesas, acompanhar o saldo financeiro e visualizar informações por meio de indicadores e relatórios interativos.

O projeto foi desenvolvido com Python e Flask no backend, SQLAlchemy para integração com bancos de dados e HTML, CSS e JavaScript no frontend.

**A aplicação está disponível online:** [Acessar FinTrack](https://fintrack-y30w.onrender.com)

## Demonstração

### Dashboard

![Dashboard do FinTrack](docs/imagens/dashboard.png)

### Relatórios financeiros

![Relatórios do FinTrack](docs/imagens/reports.png)

## Funcionalidades

- **Dashboard financeiro:** visualização de receitas, despesas, saldo e indicadores.
- **Gerenciamento de lançamentos:** cadastro, edição, listagem e exclusão de receitas e despesas.
- **Categorias personalizadas:** criação e gerenciamento de categorias financeiras.
- **Filtros:** consulta de lançamentos por mês, categoria, tipo e pesquisa.
- **Gráficos interativos:** visualização do fluxo financeiro e distribuição de despesas.
- **Relatórios financeiros:** análise por períodos, anos e meses.
- **Saldo acumulado:** acompanhamento da evolução do resultado financeiro.
- **Responsividade:** interface adaptada para diferentes tamanhos de tela.
- **Testes automatizados:** testes utilizando Pytest.

## Tecnologias utilizadas

| Tecnologia | Utilização |
|---|---|
| Python | Linguagem principal do backend |
| Flask | Framework web |
| Flask-SQLAlchemy | Integração com bancos de dados |
| SQLite | Banco de dados no ambiente de desenvolvimento |
| PostgreSQL | Banco de dados em produção |
| Neon | Hospedagem do banco PostgreSQL |
| Render | Hospedagem da aplicação |
| HTML5 | Estrutura das páginas |
| CSS3 | Estilização e responsividade |
| JavaScript | Interatividade e comunicação com a API |
| Chart.js | Gráficos financeiros |
| Pytest | Testes automatizados |

## Estrutura do projeto

```text
FinTrack/
│
├── app/
│   ├── models/
│   │   ├── category.py
│   │   └── transaction.py
│   │
│   ├── routes/
│   │   ├── transactions.py
│   │   └── reports.py
│   │
│   ├── static/
│   │   ├── css/
│   │   ├── js/
│   │   └── ...
│   │
│   ├── templates/
│   │   ├── index.html
│   │   └── reports.html
│   │
│   ├── extensions.py
│   └── __init__.py
│
├── docs/
│   └── imagens/
│       ├── dashboard.png
│       └── reports.png
│
├── tests/
│   ├── conftest.py
│   ├── test_app.py
│   ├── test_categories.py
│   ├── test_transactions.py
│   └── test_reports.py
│
├── instance/
├── requirements.txt
├── run.py
└── README.md
```

## Como executar o projeto

### 1. Pré-requisitos

- Python 3.13 ou superior compatível com as dependências.
- Git.

### 2. Clone o repositório

```bash
git clone https://github.com/PauloLeviLL/FInTrack.git
cd FInTrack
```

### 3. Crie um ambiente virtual

```bash
python -m venv .venv
```

### 4. Ative o ambiente virtual

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
```

**Linux/macOS:**

```bash
source .venv/bin/activate
```

### 5. Instale as dependências

```bash
python -m pip install -r requirements.txt
```

### 6. Execute a aplicação

```bash
python run.py
```

A aplicação estará disponível em:

```text
http://127.0.0.1:5000
```

No ambiente local, o projeto utiliza SQLite automaticamente.

## Executando os testes

Com o ambiente virtual ativado, execute:

```bash
python -m pytest -v
```

Para visualizar a cobertura de testes:

```bash
python -m pytest --cov=app --cov-report=term-missing
```

## Deploy e infraestrutura

O FinTrack está publicado utilizando:

- **Render:** hospedagem da aplicação Flask.
- **Neon:** hospedagem do banco de dados PostgreSQL.

A aplicação utiliza variáveis de ambiente para configurar a conexão com o banco de dados e a chave secreta.

No ambiente de desenvolvimento, utiliza SQLite. Em produção, utiliza PostgreSQL.

## Objetivos do projeto

O FinTrack foi desenvolvido como projeto de estudo e portfólio, com o objetivo de praticar:

- Desenvolvimento de aplicações web com Flask.
- Criação de APIs e operações CRUD.
- Modelagem e relacionamento de bancos de dados.
- Manipulação de dados com SQLAlchemy.
- Integração entre frontend e backend.
- Construção de interfaces responsivas.
- Testes automatizados e organização de código.
- Publicação e hospedagem de aplicações web.

## Autor

**Paulo Levi**

Estudante de Engenharia de Software e desenvolvedor em formação.

[GitHub](https://github.com/PauloLeviLL)