export const clear = ({ commit, state }) => {
  console.info( 'action: clear' );

  commit('clear');
}



export const connect_to_box = ({ commit, state }) => {
  console.info( 'action: connect_to_box' );

  if ( state._user_box === null )
    commit('connect_to_box');
}



export const hydrate_messages = ({ commit, state }, params) => {
  console.info( 'action: hydrate_messages' );

  // Não consulte o Firestore antes da verificação global do navegador.
  if (state.turnstileRequired && !state.turnstileVerified) {
    return;
  }

  if (state._user_box === null) {
    commit('messages_failed', 'Não foi possível identificar a caixa de entrada. Atualize a página e tente novamente.');
    return;
  }

  if (state._unsubscribe) {
    state._unsubscribe();
    state._unsubscribe = null;
  }

  commit('loading_messages');

  try {
    state._unsubscribe = state._user_box.onSnapshot((querySnapshot) => {
      querySnapshot.docChanges().forEach((change) => {
        var res = change.doc.data();
        res.key = change.doc.id;

        commit(`${change.type}_messages`, res);
      });

      commit('sort_messages');
      commit('messages_loaded');
    }, (error) => {
      console.error('hydrate_messages: falha ao buscar emails', error);
      commit('messages_failed', 'A entrega atrasou. Não foi possível buscar os emails agora.');
    });
  } catch (error) {
    console.error('hydrate_messages: falha ao iniciar a consulta', error);
    commit('messages_failed', 'A entrega atrasou. Não foi possível buscar os emails agora.');
  }
}
