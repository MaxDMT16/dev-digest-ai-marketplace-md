# Architecture

1. Dependencies point inwards: `http` and `infrastructure` → `application` → `domain`. `domain` imports nothing.
2. Routes parse the request, call one use case and map the result to a response. They hold no business rules.
3. Use cases get the repository as an argument. They never import from `infrastructure` or `http`.
4. Every query is limited to the signed-in customer inside the use case, not in the route.
5. Error responses have the shape `{ "error": "<snake_case_code>" }`.
