# Garage 99

Controle de manutenção do Civic 1999.

## Colocar no ar

Precisa de uma conta na Vercel e do Node 22 ou mais novo no computador.

1. Extraia a pasta, abra o terminal dentro dela e rode `npx vercel login` e depois `npx vercel`. Aceite as opções sugeridas. Isso cria o projeto.
2. No site da Vercel, abra o projeto, vá em **Storage**, crie um banco **Neon** no plano grátis, região São Paulo, e conecte ao projeto. O `DATABASE_URL` é preenchido sozinho.
3. Em **Settings > Environment Variables**, crie:
   - `APP_PASSWORD`: a senha para entrar no app. Use uma longa.
   - `CRON_SECRET`: um texto aleatório com 16 letras ou mais. Não precisa decorar.
4. No terminal, rode `npx vercel --prod`. O endereço do app aparece no final.

As tabelas e o plano do Civic são criados sozinhos na primeira vez que você entra.

## Instalar no iPhone

1. Abra o endereço no **Safari**, toque em Compartilhar e em **Adicionar à Tela de Início**.
2. Abra pelo ícone e entre com a senha.
3. Em Ajustes (canto superior direito), toque em **Ativar lembretes** e depois em **Enviar teste**.

## Atualizar

Troque os arquivos nesta mesma pasta e rode `npx vercel --prod`. Os dados ficam no banco e não mudam.

## Ajustes comuns

- Tom do azul: as duas primeiras cores de `app/globals.css`.
- Intervalos: na aba Plano do próprio app. `lib/plano.ts` só vale para um banco novo.
- Horário do lembrete: `vercel.json`, em UTC. `0 12 * * *` é 9h em São Paulo. No plano grátis pode sair até 1 hora depois.

## Rodar no computador

Copie `.env.example` para `.env.local`, preencha e rode `npm install` e `npm run dev`. Testes: `npm test`.
