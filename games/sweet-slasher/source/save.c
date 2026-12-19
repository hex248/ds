// the best time lives in the card's save eeprom, as on a retail card: a 64 kbit
// eeprom with two address bytes and 32-byte pages.
//
// transfers are driven by hand rather than with libnds' card eeprom helpers:
// those keep chip select held between transfers, which emulators such as
// desmume never see end, so it can't size the save and drops the next command.
// here, as in retail code, the hold bit is released for the last byte of each
// transfer.
#include "save.h"

#include <nds.h>

#define SAVE_MAGIC 0x4c535753 // "SWSL"

typedef struct {
  uint32_t magic;
  uint32_t best;
  uint32_t check;
} SaveData;

static uint8_t transfer(uint8_t value, bool last) {
  REG_AUXSPICNT = CARD_ENABLE | CARD_SPI_ENABLE | (last ? 0 : CARD_SPI_HOLD);
  REG_AUXSPIDATA = value;
  eepromWaitBusy();
  return REG_AUXSPIDATA;
}

static void command(uint8_t cmd, uint16_t address, uint8_t *data, uint32_t length, bool write) {
  transfer(cmd, false);
  transfer(address >> 8, false);
  transfer(address & 0xff, length == 0);
  for (uint32_t i = 0; i < length; i++) {
    uint8_t in = transfer(write ? data[i] : 0, i == length - 1);
    if (!write) data[i] = in;
  }
}

static void finish(void) {
  REG_AUXSPICNT = 0;
}

uint32_t saveLoadBest(void) {
  sysSetCardOwner(BUS_OWNER_ARM9);
  SaveData data;
  command(SPI_EEPROM_READ, 0, (uint8_t *)&data, sizeof(data), false);
  finish();
  if (data.magic != SAVE_MAGIC || data.check != (data.best ^ 0xa5a5a5a5)) return 0;
  return data.best;
}

void saveStoreBest(uint32_t best) {
  sysSetCardOwner(BUS_OWNER_ARM9);
  SaveData data = { SAVE_MAGIC, best, best ^ 0xa5a5a5a5 };
  transfer(SPI_EEPROM_WREN, true);
  command(SPI_EEPROM_PP, 0, (uint8_t *)&data, sizeof(data), true);
  // wait for the write to finish (status bit 0 is write-in-progress)
  for (int tries = 0; tries < 100000; tries++) {
    transfer(SPI_EEPROM_RDSR, false);
    if (!(transfer(0, true) & 1)) break;
  }
  finish();
}
