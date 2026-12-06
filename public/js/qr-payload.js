/* Conteúdo dos QR Codes que o Juggluco lê para iniciar o sensor.
   Mesmo texto que o gerador antigo (api.qrserver.com) colocava no QR Code;
   conferido decodificando os QR Codes antigos.
   Usado no navegador (window.TNDQrPayload) e nos testes (require). */
(function (root, factory) {
    var api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.TNDQrPayload = api;
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var GS = String.fromCharCode(29); // separador de grupo (GS1)

    var KINDS = {
        // Caixa: (XX) + 18 números
        sibionics: {
            lengths: [2, 18],
            build: function (v) {
                return '0' + '0106972831641803112412201130122010LT8J381085F' + '0' + v[0] + v[1];
            }
        },
        // Número de série (SN) com 10 caracteres
        smart2: {
            lengths: [10],
            build: function (v) {
                return '0' + '0106958590310112112511171727031610QF25K065' + GS + '21' + v[0];
            }
        }
    };

    // Deixa só letras e números, em maiúsculas (aceita o que a pessoa digitar com espaços)
    function clean(value) {
        return String(value == null ? '' : value).toUpperCase().replace(/[^0-9A-Z]/g, '');
    }

    function lengths(kind) {
        return KINDS[kind] ? KINDS[kind].lengths.slice() : [];
    }

    // Retorna o texto do QR Code, ou null se faltar algum caractere
    function build(kind, values) {
        var spec = KINDS[kind];
        if (!spec) return null;
        var cleaned = (values || []).map(clean);
        if (cleaned.length !== spec.lengths.length) return null;
        for (var i = 0; i < cleaned.length; i++) {
            if (cleaned[i].length !== spec.lengths[i]) return null;
        }
        return spec.build(cleaned);
    }

    return { build: build, clean: clean, lengths: lengths, GS: GS };
}));
