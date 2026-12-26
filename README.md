# Garage 99

Controle de manutenção do Civic 1999.

## Colocar no ar

1. Suba o conteúdo desta pasta em um repositório do GitHub (arraste os arquivos e as pastas, não use o seletor de arquivos).
2. Em vercel.com/new, importe o repositório e publique.
3. No projeto da Vercel, vá em **Storage**, crie um banco **Neon** no plano grátis, região São Paulo, e conecte.
4. Em **Settings > Environment Variables**, crie `CRON_SECRET` com um texto aleatório de 16 letras ou mais. É só para os lembretes.
5. Em **Deployments**, faça um **Redeploy**.

As tabelas e os prazos do Civic são criados sozinhos na primeira vez que o app abre.

O app não tem senha: quem tiver o endereço consegue ver e mudar os dados.

## Instalar no iPhone

1. Abra o endereço no **Safari**, toque em Compartilhar e em **Adicionar à Tela de Início**.
2. Abra pelo ícone. Em Ajustes (canto superior direito), toque em **Ativar lembretes** e depois em **Enviar teste**.
3. No primeiro "Abasteci", permita a localização.

## Atualizar

Suba os arquivos novos no mesmo repositório. A Vercel publica sozinha. Os dados ficam no banco e não mudam.

## Dados

- Ficam no banco Neon, não no iPhone.
- Uma cópia por dia de uso fica guardada por 90 dias no mesmo banco. Para voltar: Ajustes, Voltar para uma cópia.
- Para ter uma cópia fora do banco, use Ajustes, Baixar backup.
- Os postos vêm do OpenStreetMap. A localização é enviada só para achar os postos em volta.

## Ajustes comuns

- Tom do azul: as duas primeiras cores de `app/globals.css`.
- Intervalos: na aba Revisões do próprio app. `lib/plano.ts` só vale para um banco novo.
- Horário do lembrete: `vercel.json`, em UTC. `0 12 * * *` é 9h em São Paulo. No plano grátis pode sair até 1 hora depois.

## Rodar no computador

Copie `.env.example` para `.env.local`, preencha e rode `npm install` e `npm run dev`. Testes: `npm test`.
