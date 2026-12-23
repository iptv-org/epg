# globoplay.globo.com

https://globoplay.globo.com/programacao/ _[Geo-blocked]_

The channels are only listed for requests coming from Brazil.

### TV Globo affiliates

TV Globo has one schedule per affiliate (local news and other local slots). The API picks the affiliate from a pair of coordinates, so add them to the `site_id` after a `#`, as `<id>#<latitude>,<longitude>`:

```xml
<channel site="globoplay.globo.com" site_id="6120663#-22.9056,-47.0608" lang="pt" xmltv_id="">EPTV Campinas</channel>
<channel site="globoplay.globo.com" site_id="6120663#-23.5505,-46.6333" lang="pt" xmltv_id="">TV Globo São Paulo</channel>
```

Without coordinates the API returns the network schedule, where the local slots are named "Praça TV".

### Download the guide

```sh
npm run grab --- --sites=globoplay.globo.com
```

### Update channel list

```sh
npm run channels:parse --- --config=./sites/globoplay.globo.com/globoplay.globo.com.config.js --output=./sites/globoplay.globo.com/globoplay.globo.com.channels.xml
```

### Test

```sh
npm test --- globoplay.globo.com
```
