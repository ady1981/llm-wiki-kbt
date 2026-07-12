V=`poetry version | awk '{print $2}'`
docker build --tag=llm-wiki-ktb:$V .
