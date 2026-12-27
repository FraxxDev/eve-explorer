/** Cargo inserito dall'utente: resta disponibile cambiando sezione. */
class Cargo {
  text = $state('');
  origin = $state<number | undefined>();
}

export const cargo = new Cargo();
