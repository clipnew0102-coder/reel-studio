#!/usr/bin/env bash
# The voice (Kokoro) needs espeak-ng. Its bundled copy needs glibc 2.29+, which AlmaLinux/RHEL 8 do not have,
# so install the system espeak-ng (EPEL), or build it from source when no package exists.
set -uo pipefail
have() { ldconfig -p 2>/dev/null | grep -q 'libespeak-ng.so.1' || ls /usr/local/lib/libespeak-ng.so.1 >/dev/null 2>&1; }
if have; then echo "espeak-ng already installed"; exit 0; fi
if command -v apt-get >/dev/null; then
  apt-get install -y espeak-ng libespeak-ng1 && have && exit 0
else
  dnf install -y epel-release >/dev/null 2>&1 || true
  dnf install -y espeak-ng && have && exit 0
  echo "No espeak-ng package: building it from source (2-4 minutes)"
  dnf install -y autoconf automake libtool make gcc gcc-c++ pkgconfig git >/dev/null
fi
T=$(mktemp -d)
git clone -q --depth 1 --branch 1.51 https://github.com/espeak-ng/espeak-ng.git "$T/e" \
  && (cd "$T/e" && ./autogen.sh >/dev/null && ./configure --prefix=/usr/local >/dev/null && make -j"$(nproc)" >/dev/null && make install >/dev/null) \
  && echo /usr/local/lib > /etc/ld.so.conf.d/espeak-ng.conf && ldconfig
rm -rf "$T"
have && echo "espeak-ng built" || { echo "espeak-ng install FAILED"; exit 1; }
