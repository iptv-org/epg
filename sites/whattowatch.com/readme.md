# whattowatch.com

https://www.whattowatch.com/uk-tv-guide

### Download the guide

```sh
npm run grab --- --sites=whattowatch.com
```

### Update channel list

```sh
npm run channels:parse --- --config=./sites/whattowatch.com/whattowatch.com.config.js --output=./sites/whattowatch.com/whattowatch.com.channels.xml
```

### Test

```sh
npm test --- whattowatch.com
```
