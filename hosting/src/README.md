# tuamaeaquelaursa.com

> Crie um email descartável @tuamaeaquelaursa.com

## Build Setup

``` bash
# install dependencies
npm install

# serve with hot reload at localhost:8080
npm run dev

# build for production with minification
npm run build

# build for production and view the bundle analyzer report
npm run build --report
```

For a detailed explanation on how things work, check out the [guide](http://vuejs-templates.github.io/webpack/) and [docs for vue-loader](http://vuejs.github.io/vue-loader).

 
## Proteção com Cloudflare Turnstile

A aplicação executa uma única verificação Turnstile no componente global, antes de iniciar a consulta da caixa de entrada. O token é validado no servidor por meio da função `verifyTurnstile`; a chave secreta nunca deve ser incluída no código entregue ao navegador.

1. Crie um widget Turnstile no painel da Cloudflare e cadastre o hostname `tuamaeaquelaursa.com`.
2. Ative **Pre-clearance** no widget e selecione o nível **Interactive**, para que o cookie `cf_clearance` também cubra desafios interativos da zona.
3. Informe a chave pública do widget em `hosting/src/config/app.js`, na propriedade `hostingConfig.turnstileSiteKey`.
4. Configure a chave secreta no Firebase Functions e o hostname esperado:

   ```bash
   firebase functions:config:set cloudflare.turnstile_secret="SUA_CHAVE_SECRETA" cloudflare.turnstile_hostname="tuamaeaquelaursa.com"
   ```

5. Publique a função e a aplicação:

   ```bash
   firebase deploy --only functions:verifyTurnstile
   npm run deploy
   ```

O HTML inicial precisa ser entregue sem uma Challenge Page intersticial, para que o navegador consiga carregar o widget. No painel da Cloudflare, ajuste as regras de segurança para permitir essa primeira página e use o Pre-clearance para liberar as requisições protegidas seguintes. Não aplique desafios intersticiais a chamadas de API ou preflight `OPTIONS` de aplicações SPA.

Sem uma chave pública configurada, a aplicação mantém o comportamento anterior e não exige Turnstile. Quando a integração está habilitada, a caixa de entrada aguarda a validação no servidor e oferece nova tentativa caso a consulta ao Firestore falhe.
