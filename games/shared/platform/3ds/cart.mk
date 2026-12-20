# builds a native cart's build/3ds/$(NAME).3dsx with devkitarm and libctru. a
# cart's platform/3ds/Makefile sets NAME, TITLE, DESCRIPTION and AUTHOR, then
# includes this. run from the cart's directory through its build.sh (see
# games/shared/cart.sh), which generates gen/ first and runs make inside the
# devkitpro/devkitarm container with the whole of games/ mounted.

include $(DEVKITARM)/base_tools

CTRULIB  := $(DEVKITPRO)/libctru
SHARED   := ../shared/source
PLATFORM := ../shared/platform/3ds
OUT      := build/3ds
ARCH     := -march=armv6k -mtune=mpcore -mfloat-abi=hard -mtp=soft
CFLAGS   := -O2 -Wall -std=gnu11 -mword-relocations -ffunction-sections $(ARCH) -D__3DS__ \
            -DCART_NAME='"$(NAME)"' -Isource -Igen -I$(SHARED) -I$(CTRULIB)/include
LDFLAGS  := -specs=3dsx.specs $(ARCH) -L$(CTRULIB)/lib
LIBS     := -lctru -lm

SOURCES        := $(wildcard source/*.c) gen/assets.c gen/sounds.c gen/music.c
SHARED_SOURCES := $(wildcard $(SHARED)/*.c) $(PLATFORM)/main.c
OBJECTS        := $(patsubst %.c,$(OUT)/%.o,$(SOURCES)) $(patsubst ../shared/%.c,$(OUT)/shared/%.o,$(SHARED_SOURCES))
HEADERS        := $(wildcard source/*.h) $(wildcard $(SHARED)/*.h) gen/assets.h gen/sounds.h gen/music.h

$(OUT)/$(NAME).3dsx: $(OUT)/$(NAME).elf $(OUT)/$(NAME).smdh
	3dsxtool $< $@ --smdh=$(OUT)/$(NAME).smdh

$(OUT)/$(NAME).smdh: gen/icon.png
	smdhtool --create "$(TITLE)" "$(DESCRIPTION)" "$(AUTHOR)" $< $@

$(OUT)/$(NAME).elf: $(OBJECTS)
	$(CC) $(LDFLAGS) $^ $(LIBS) -o $@

$(OUT)/%.o: %.c $(HEADERS)
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -c $< -o $@

$(OUT)/shared/%.o: ../shared/%.c $(HEADERS)
	@mkdir -p $(dir $@)
	$(CC) $(CFLAGS) -c $< -o $@

.PHONY: clean
clean:
	rm -rf $(OUT)
