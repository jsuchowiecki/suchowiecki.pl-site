#!/bin/sh
# Called by sftp. Gives it the password from the macOS Keychain, and answers nothing else.
case "$1" in
  *assword*) exec security find-generic-password -s suchowiecki.pl-sftp -a "$SFTP_USER" -w ;;
  *) exit 1 ;;
esac
