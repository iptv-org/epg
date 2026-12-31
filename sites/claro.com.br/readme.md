# claro.com.br

https://www.claro.com.br/tv-por-assinatura/programacao/grade _[Geo-blocked]_

### Download the guide

```sh
npm run grab --- --sites=claro.com.br
```

### Update channel list

```sh
npm run channels:parse --- --config=./sites/claro.com.br/claro.com.br.config.js --output=./sites/claro.com.br/claro.com.br.channels.xml
```

Claro's lineup differs per city (local network affiliates such as EPTV Campinas exist only in their city). `site_id` is `<id_cidade>_<id_canal>`; the default list is city 1. To list another city's channels (e.g. Campinas, `id_cidade` 11), pass `--set=city:<id_cidade>`:

```sh
npm run channels:parse --- --config=./sites/claro.com.br/claro.com.br.config.js --output=./sites/claro.com.br/claro.com.br_campinas.channels.xml --set=city:11
```

City ids: `https://programacao.claro.com.br/gatekeeper/cidade/select?q=nome_novo:campinas*&wt=json`

A channel can also be listed without a city, as `site_id="<id_canal>"`. The guide then comes from any one city that has the channel. Use this for channels with the same programmes everywhere, not for local affiliates.

### Test

```sh
npm test --- claro.com.br
```
