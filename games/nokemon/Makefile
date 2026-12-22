#---------------------------------------------------------------------------------------------------------------------
# nokémon, a butano project (see vendor/butano/template/Makefile for every setting). build.sh runs this in the
# pinned devkitarm container after generating gen/ from tools/.
#---------------------------------------------------------------------------------------------------------------------
TARGET      	:=  nokemon
BUILD       	:=  build-gba
LIBBUTANO   	:=  vendor/butano/butano
PYTHON      	:=  python3
SOURCES     	:=  source gen/source
INCLUDES    	:=  source gen/include
DATA        	:=  gen/data
GRAPHICS    	:=  gen/graphics
AUDIO       	:=  gen/audio
AUDIOBACKEND	:=  maxmod
AUDIOTOOL		:=
DMGAUDIO    	:=
DMGAUDIOBACKEND	:=  null
ROMTITLE    	:=  NOKEMON
ROMCODE     	:=  NKMN
USERFLAGS   	:=  -DBN_CFG_SPRITES_MAX_SORT_LAYERS=32
USERCXXFLAGS	:=
USERASFLAGS 	:=
USERLDFLAGS 	:=
USERLIBDIRS 	:=
USERLIBS    	:=
DEFAULTLIBS 	:=
STACKTRACE		:=
USERBUILD   	:=
EXTTOOL     	:=

ifndef LIBBUTANOABS
	export LIBBUTANOABS	:=	$(realpath $(LIBBUTANO))
endif

include $(LIBBUTANOABS)/butano.mak
