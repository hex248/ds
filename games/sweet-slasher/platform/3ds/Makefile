# builds build/3ds/sweet-slasher.3dsx with devkitarm and libctru. run from the
# game's directory through build.sh, which generates gen/ first and runs this
# inside the devkitpro/devkitarm container.

include $(DEVKITARM)/base_tools

NAME        := sweet-slasher
TITLE       := Sweet Slasher
DESCRIPTION := Swirl through the sugar swarm
AUTHOR      := ds.ob248.com

CTRULIB := $(DEVKITPRO)/libctru
OUT     := build/3ds
ARCH    := -march=armv6k -mtune=mpcore -mfloat-abi=hard -mtp=soft
CFLAGS  := -O2 -Wall -std=gnu11 -mword-relocations -ffunction-sections $(ARCH) -D__3DS__ \
           -Isource -Igen -I$(CTRULIB)/include
LDFLAGS := -specs=3dsx.specs $(ARCH) -L$(CTRULIB)/lib
LIBS    := -lctru -lm

SOURCES := $(wildcard source/*.c) gen/assets.c gen/sounds.c gen/music.c platform/3ds/main.c
OBJECTS := $(patsubst %.c,$(OUT)/%.o,$(SOURCES))

$(OUT)/$(NAME).3dsx: $(OUT)/$(NAME).elf $(OUT)/$(NAME).smdh
	3dsxtool $< $@ --smdh=$(OUT)/$(NAME).smdh

$(OUT)/$(NAME).smdh: gen/icon.png
	smdhtool --create "$(TITLE)" "$(DESCRIPTION)" "$(AUTHOR)" $< $@

$(OUT)/$(NAME).elf: $(OBJECTS)
	$(CC) $(LDFLAGS) $^ $(LIBS) -o $@

$(OUT)/%.o: %.c $(wildcard source/*.h) gen/assets.h gen/sounds.h gen/music.h
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -c $< -o $@

.PHONY: clean
clean:
	rm -rf $(OUT)
