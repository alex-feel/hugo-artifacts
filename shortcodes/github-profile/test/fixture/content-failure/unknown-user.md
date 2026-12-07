---
title: 'Unknown user'
description: 'The identity chip for a login GitHub does not know.'
---

The fixture seam answers this login with the envelope GitHub returns for an unknown login: a null user and one `NOT_FOUND` error. The module's real fetch partial classifies it as `not-found`, warns once, and the widget degrades to the identity chip built from the shortcode's own parameters, with no image and nothing fetched.

{{< github-profile user="no-such-fixture-user" sections="identity" >}}
