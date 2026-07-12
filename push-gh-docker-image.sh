V=`poetry version | awk '{print $2}'`
docker tag llm-wiki-ktb:$V ghcr.io/ady1981/llm-wiki-ktb:$V
docker push ghcr.io/ady1981/llm-wiki-ktb:$V
