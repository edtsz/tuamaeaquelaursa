<template>
  <div v-if="_hosting.turnstileSiteKey" class="global-turnstile">
    <div ref="widget"></div>
    <div v-if="error" class="global-turnstile-error" role="alert" aria-live="polite">
      <p>{{error}}</p>
      <button type="button" v-on:click="retry">Tentar novamente</button>
    </div>
  </div>
</template>

<script>
  import { mapState } from 'vuex';
  import firebase from 'firebase/compat/app';
  import 'firebase/compat/functions';

  export default {
    name: 'GlobalTurnstile',
    data() {
      return {
        widgetId: null,
        error: null,
      };
    },
    computed: mapState([ '_hosting' ]),
    mounted() {
      if (this._hosting.turnstileSiteKey) {
        this.loadScript();
      }
    },
    beforeDestroy() {
      if (window.turnstile && this.widgetId !== null) {
        window.turnstile.remove(this.widgetId);
      }
    },
    methods: {
      loadScript() {
        if (typeof window === 'undefined') {
          return;
        }

        if (window.turnstile) {
          this.renderWidget();
          return;
        }

        let script = document.querySelector('script[data-turnstile-script]');
        if (script) {
          script.addEventListener('load', this.renderWidget, { once: true });
          script.addEventListener('error', this.handleScriptError, { once: true });
          return;
        }

        script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.async = true;
        script.defer = true;
        script.setAttribute('data-turnstile-script', 'true');
        script.onload = this.renderWidget;
        script.onerror = this.handleScriptError;
        document.head.appendChild(script);
      },
      renderWidget() {
        if (!window.turnstile || !this.$refs.widget || this.widgetId !== null) {
          return;
        }

        this.widgetId = window.turnstile.render(this.$refs.widget, {
          sitekey: this._hosting.turnstileSiteKey,
          theme: 'auto',
          size: 'flexible',
          appearance: 'interaction-only',
          callback: this.verifyToken,
          'error-callback': this.handleWidgetError,
          'timeout-callback': this.handleTimeout,
          'refresh-expired': 'auto',
          retry: 'auto',
        });
      },
      async verifyToken(token) {
        this.error = null;

        try {
          const verify = firebase.functions().httpsCallable('verifyTurnstile');
          const result = await verify({ token });

          if (!result.data || result.data.success !== true) {
            throw new Error('A verificação não foi confirmada pelo servidor.');
          }

          this.$store.commit('set_turnstile_verified', true);
          this.$store.commit('set_turnstile_error', null);

          if (this.$route.params.email) {
            this.$store.dispatch('hydrate_messages', this.$route.params);
          }
        } catch (error) {
          console.error('Falha na validação do Cloudflare Turnstile:', error);
          this.error = 'Não foi possível concluir a verificação de segurança. Tente novamente.';
          this.$store.commit('set_turnstile_verified', false);
          this.$store.commit('set_turnstile_error', this.error);
          this.resetWidget();
        }
      },
      handleScriptError() {
        const script = document.querySelector('script[data-turnstile-script]');
        if (script && script.parentNode) {
          script.parentNode.removeChild(script);
        }

        this.error = 'Não foi possível carregar a verificação de segurança. Verifique sua conexão e tente novamente.';
        this.$store.commit('set_turnstile_error', this.error);
      },
      handleWidgetError(errorCode) {
        console.error('Erro do Cloudflare Turnstile:', errorCode);
        this.error = 'A verificação de segurança falhou. Tente novamente.';
        this.$store.commit('set_turnstile_error', this.error);
      },
      handleTimeout() {
        this.error = 'A verificação demorou mais que o esperado. Tente novamente.';
      },
      resetWidget() {
        if (window.turnstile && this.widgetId !== null) {
          window.turnstile.reset(this.widgetId);
        }
      },
      retry() {
        this.error = null;

        if (window.turnstile && this.widgetId !== null) {
          this.resetWidget();
          return;
        }

        const script = document.querySelector('script[data-turnstile-script]');
        if (script && script.parentNode) {
          script.parentNode.removeChild(script);
        }

        this.loadScript();
      },
    },
  }
</script>

<style lang="scss" scoped>
  .global-turnstile {
    position: fixed;
    top: 1rem;
    right: 1rem;
    z-index: 9999;
    max-width: calc(100vw - 2rem);

    &-error {
      max-width: 24rem;
      padding: .75rem 1rem;
      border-radius: .5rem;
      background: #fff;
      color: #333;
      box-shadow: 0 2px 12px rgba(0, 0, 0, .18);
      font-size: .9rem;

      p {
        margin: 0 0 .5rem;
      }

      button {
        cursor: pointer;
      }
    }
  }
</style>
