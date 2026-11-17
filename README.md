# Market Masters

Landing page em HTML, CSS e JavaScript. `index.html` é a página principal.

## Executar e publicar

Use `vercel dev` para abrir a página localmente. Para testar o envio do formulário, configure `MAKE_WEBHOOK_URL` em `.env.local` antes de iniciar o servidor.

Na Vercel, configure `MAKE_WEBHOOK_URL` com a URL do webhook do Make nos ambientes que receberão leads e gere um novo deploy. O formulário envia para `/api/leads`, que repassa os campos ao Make.
