# Garage 99

Manutenção e gasolina do Civic 1999. Os dados ficam no próprio aparelho, sem banco e sem senha.

## Publicar

Cada commit na `main` publica sozinho na Vercel. Não precisa de nenhuma variável nem de banco.

## Instalar no iPhone

1. Abra o endereço no **Safari**, toque em Compartilhar e em **Adicionar à Tela de Início**.
2. Use sempre pelo ícone. O Safari e o app instalado guardam dados separados.

## Dados

- Ficam num JSON no aparelho (IndexedDB). Atualizar o código não apaga nada.
- Apagar o app, trocar de iPhone ou mudar o endereço do site começa do zero. Antes, use Ajustes, Salvar backup, e depois Usar backup.
- O app guarda uma cópia por dia de uso, por 60 dias, no mesmo aparelho.
- Os postos vêm do OpenStreetMap. A localização é enviada só para achar os postos em volta.

## Ajustes comuns

- Tom do azul: as duas primeiras cores de `app/globals.css`.
- Intervalos: na aba Revisões do próprio app. `lib/plano.ts` só vale para quem ainda não tem dados.

## Rodar no computador

Rode `npm install` e `npm run dev`. Testes: `npm test`.
