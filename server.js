require("dotenv").config();
const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
app.use(express.json());

// ===============================
//  LIGAÇÃO À BASE DE DADOS
// ===============================
const pool = mysql.createPool({
  host: process.env.DATABASE_HOST,
  port: Number(process.env.DATABASE_PORT),
  user: process.env.DATABASE_USER,
  password: process.env.DATABASE_PASSWORD,
  database: process.env.DATABASE_NAME,
});

// ===============================
//  VALIDAÇÃO DOS DADOS
// ===============================
const generosValidos = [
  "acao",
  "comedia",
  "drama",
  "terror",
  "ficcao",
  "documentario",
  "animacao",
  "outro",
];

function validarFilme(body) {
  const anoAtual = new Date().getFullYear();

  if (!body.titulo || body.titulo.length < 2) {
    return "O título é obrigatório e deve ter pelo menos 2 caracteres";
  }

  if (!body.realizador) {
    return "O realizador é obrigatório";
  }

  if (!body.genero || !generosValidos.includes(body.genero)) {
    return "O género é inválido";
  }

  if (!body.ano || body.ano < 1900 || body.ano > anoAtual) {
    return "O ano é inválido";
  }

  if (!body.tipo || !["filme", "serie"].includes(body.tipo)) {
    return "O tipo deve ser 'filme' ou 'serie'";
  }

  if (body.avaliacao !== undefined) {
    if (body.avaliacao < 1 || body.avaliacao > 5) {
      return "A avaliação deve estar entre 1 e 5";
    }
  }

  return null;
}

// ===============================
//  ENDPOINTS
// ===============================

// GET /api/estado
app.get("/api/estado", (req, res) => {
  res.json({ mensagem: "API ativa" });
});

// GET /api/filmes
app.get("/api/filmes", async (req, res) => {
  const [rows] = await pool.query("SELECT * FROM filmes");
  res.json(rows);
});

// GET /api/filmes/:id
app.get("/api/filmes/:id", async (req, res) => {
  const id = req.params.id;

  const [rows] = await pool.query("SELECT * FROM filmes WHERE id = ?", [id]);

  if (rows.length === 0) {
    return res.status(404).json({ erro: "Filme não encontrado" });
  }

  res.json(rows[0]);
});

// POST /api/filmes
app.post("/api/filmes", async (req, res) => {
  const erro = validarFilme(req.body);
  if (erro) return res.status(400).json({ erro });

  const { titulo, realizador, genero, ano, tipo, avaliacao } = req.body;

  const sql = `
    INSERT INTO filmes (titulo, realizador, genero, ano, tipo, avaliacao)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  const [result] = await pool.query(sql, [
    titulo,
    realizador,
    genero,
    ano,
    tipo,
    avaliacao ?? null,
  ]);

  const [novoFilme] = await pool.query("SELECT * FROM filmes WHERE id = ?", [
    result.insertId,
  ]);

  res.status(201).json(novoFilme[0]);
});

// PUT /api/filmes/:id
app.put("/api/filmes/:id", async (req, res) => {
  const id = req.params.id;

  const [existe] = await pool.query("SELECT * FROM filmes WHERE id = ?", [id]);
  if (existe.length === 0) {
    return res.status(404).json({ erro: "Filme não encontrado" });
  }

  const erro = validarFilme(req.body);
  if (erro) return res.status(400).json({ erro });

  const { titulo, realizador, genero, ano, tipo, avaliacao } = req.body;

  await pool.query(
    `
    UPDATE filmes 
    SET titulo=?, realizador=?, genero=?, ano=?, tipo=?, avaliacao=?
    WHERE id=?
  `,
    [titulo, realizador, genero, ano, tipo, avaliacao ?? null, id]
  );

  const [filmeAtualizado] = await pool.query(
    "SELECT * FROM filmes WHERE id = ?",
    [id]
  );

  res.json(filmeAtualizado[0]);
});

// PATCH /api/filmes/:id/visto
app.patch("/api/filmes/:id/visto", async (req, res) => {
  const id = req.params.id;

  const [rows] = await pool.query("SELECT * FROM filmes WHERE id = ?", [id]);

  if (rows.length === 0) {
    return res.status(404).json({ erro: "Filme não encontrado" });
  }

  const novoEstado = !rows[0].visto;

  await pool.query("UPDATE filmes SET visto=? WHERE id=?", [novoEstado, id]);

  const [filmeAtualizado] = await pool.query(
    "SELECT * FROM filmes WHERE id = ?",
    [id]
  );

  res.json(filmeAtualizado[0]);
});

// DELETE /api/filmes/:id
app.delete("/api/filmes/:id", async (req, res) => {
  const id = req.params.id;

  const [existe] = await pool.query("SELECT * FROM filmes WHERE id = ?", [id]);
  if (existe.length === 0) {
    return res.status(404).json({ erro: "Filme não encontrado" });
  }

  await pool.query("DELETE FROM filmes WHERE id=?", [id]);

  res.status(204).send();
});

// ===============================
//  INICIAR SERVIDOR
// ===============================
app.listen(process.env.PORT, async () => {
  console.log(`Servidor a correr na porta ${process.env.PORT}`);

  try {
    await pool.execute("SELECT 1");
    console.log("Ligação à base de dados OK");
  } catch (error) {
    console.log("Erro ao ligar à base de dados:", error);
  }
});
