# builds sweet-slasher.nds with blocksds; run through build.sh, which also
# generates gen/ (art and sound) and runs this inside the blocksds container.

NAME		:= sweet-slasher
GAME_TITLE	:= Sweet Slasher
GAME_SUBTITLE	:= Swirl through the sugar swarm
GAME_AUTHOR	:= ds.ob248.com
GAME_ICON	:= gen/icon.bmp

SOURCEDIRS	:= source gen
INCLUDEDIRS	:= gen
ARM7ELF		:= $(BLOCKSDS)/sys/arm7/main_core/arm7_minimal.elf

include $(BLOCKSDS)/sys/default_makefiles/rom_arm9/Makefile
