// Remove dados sensíveis de um texto antes de ele ser exibido.
//
// É uma proteção por padrões conhecidos: reduz muito o risco, mas não reconhece uma senha
// escrita como uma palavra comum.

const MASK = '•••';

const SECRET_NAME = '[\\w-]*(?:password|passwd|pwd|senha|secret|token|api[_-]?key|credential|auth)[\\w-]*';

const RULES = [
  // usuario:senha@servidor
  [/(:\/\/)[^\s/@]+@/g, `$1${MASK}@`],
  // Authorization: Bearer abc
  [/\b(bearer|basic)\s+[^\s"']+/gi, `$1 ${MASK}`],
  // --password abc, --token=abc, "apiKey": "abc"
  [new RegExp(`(${SECRET_NAME}["']?\\s*[=:]\\s*|--?${SECRET_NAME}\\s+)("[^"]*"?|'[^']*'?|[^\\s"',&]+)`, 'gi'), `$1${MASK}`],
  // VARIAVEL=valor
  [/\b([A-Z][A-Z0-9_]*=)("[^"]*"?|'[^']*'?|\S+)/g, `$1${MASK}`],
  // Prefixos de chaves conhecidas: OpenAI/Anthropic, GitHub, Slack, AWS, Google, JWT
  [/\b(?:sk-|gh[pousr]_|github_pat_|xox[a-z]-|AKIA|AIza|eyJ)[\w.-]+/g, MASK],
  // Sequências longas que misturam letras e números, como hashes e chaves
  [/\b(?=\w*\d)(?=\w*[a-z])\w{24,}\b/gi, MASK],
];

export function redact(text) {
  return RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}
