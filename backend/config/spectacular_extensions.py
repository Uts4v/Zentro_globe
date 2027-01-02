from drf_spectacular.extensions import OpenApiAuthenticationExtension


class StaffTokenScheme(OpenApiAuthenticationExtension):
    target_class = "pos.authentication.StaffTokenAuthentication"
    name = ["staffToken", "staffAuthorization"]
    match_subclasses = True
    priority = 1

    def get_security_requirement(self, auto_schema):
        return [{"staffToken": []}, {"staffAuthorization": []}]

    def get_security_definition(self, auto_schema):
        return [
            {
                "type": "apiKey",
                "in": "header",
                "name": "X-Zentro-Staff",
                "description": "POS/staff session token issued after a worker signs in with their PIN.",
            },
            {
                "type": "apiKey",
                "in": "header",
                "name": "Authorization",
                "description": "Alternative to X-Zentro-Staff. Enter `Staff <token>` as the value.",
            },
        ]
