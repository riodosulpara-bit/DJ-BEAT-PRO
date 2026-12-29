# DJ BEAT PRO + Cloudflare R2 (hospedagem própria)

## O que foi integrado
- A aplicação original foi mantida: dois decks, mixer, EQ, pitch, crossfader, Auto DJ local, biblioteca local, vinhetas, teclas configuráveis, painel eletrônico e visualizador.
- Nova biblioteca compartilhada pública, consultada pela API.
- Carregamento de faixas da nuvem nos Deck A e B sem alterar a cadeia de áudio/mixer.
- Painel de administração com envio múltiplo e exclusão protegidos por token.
- Os arquivos de áudio permanecem no R2; a biblioteca local continua funcionando independentemente.

## 1. Criar o bucket
1. No Cloudflare Dashboard, abra **R2 Object Storage**.
2. Crie um bucket chamado `dj-beat-pro-audio` (ou ajuste `bucket_name` em `wrangler.toml`).
3. Não habilite escrita pública no bucket. O acesso de leitura passa pela rota `/media/` do Worker.

## 2. Publicar a API Worker
Requer Node.js e Wrangler:

```bash
npm install -g wrangler
wrangler login
cd dj_beat_pro
wrangler secret put ADMIN_TOKEN
wrangler deploy
```

Quando solicitado em `ADMIN_TOKEN`, use uma senha/token longo e aleatório. Não coloque esse valor em `cloud.js`, HTML, CSS ou em repositório público.

Confira `wrangler.toml`: `APP_ORIGIN` deve ser exatamente a origem HTTPS onde seu DJ BEAT PRO está hospedado (protocolo + domínio + porta, sem caminho). Depois do deploy, copie a URL `https://...workers.dev` ou o domínio personalizado do Worker.

## 3. Publicar o aplicativo na sua hospedagem
Envie os arquivos do diretório `dj_beat_pro` para a pasta pública do seu site, preservando a estrutura:

- `index.html`
- `app.js`
- `cloud.js`
- `style.css`
- `logo-vagner.webp`

`worker.js`, `wrangler.toml` e este guia são arquivos de implantação/documentação; não é necessário servi-los no site público (embora não exponham o token).

## 4. Configurar no DJ BEAT PRO
1. Abra o DJ BEAT PRO pela URL HTTPS.
2. Na seção **Biblioteca compartilhada**, informe a URL base do Worker, por exemplo `https://dj-beat-pro-cloud.seuusuario.workers.dev`.
3. Clique **SALVAR API**. A lista pública será carregada.
4. Para administrar, cole o valor de `ADMIN_TOKEN` e clique **ATIVAR SESSÃO**.
5. Use **ENVIAR MÚSICAS** para enviar arquivos de áudio. Para remover uma faixa, use **EXCLUIR**.
6. Encerre a sessão administrativa ao terminar.

## Rotas da API
- `GET /api/health` — verificação de disponibilidade.
- `GET /api/tracks` — catálogo público (metadados e URL de reprodução).
- `GET /media/tracks/...` — streaming público, incluindo requisições HTTP Range para seek/avanço no áudio.
- `POST /api/upload` — upload multipart protegido por `Authorization: Bearer ADMIN_TOKEN` (até 100 arquivos por lote).
- `DELETE /api/tracks/{key}` — exclusão protegida pelo mesmo token.

## Observações de segurança e operação
- Biblioteca pública significa que qualquer pessoa que conheça o endereço da API pode listar e reproduzir as faixas. Não envie material que não tenha autorização para compartilhar.
- O token administrativo é mantido apenas em memória durante a sessão da página e não é salvo no `localStorage`.
- Restrinja `APP_ORIGIN` à origem exata do site. CORS não substitui autenticação; operações de escrita também exigem o token.
- Configure limites/alertas de uso e custos no painel Cloudflare. O Worker limita cada lote a 100 arquivos; defina limites adicionais conforme o tamanho e o tráfego esperados.
- O plano de implantação não cria contas individuais, cobrança ou moderação. A biblioteca é pública conforme solicitado.
- A primeira versão do catálogo lista até 1.000 objetos por consulta. Se a biblioteca ultrapassar esse volume, implemente paginação via cursor antes de crescer além desse limite.
- Faça backup dos arquivos originais antes de remover faixas do bucket.

## Compatibilidade
O aplicativo precisa ser servido por HTTPS (ou localhost) para uso normal do navegador. A biblioteca local continua temporária conforme a versão original: arquivos locais precisam ser importados novamente após recarregar/fechar a página.
