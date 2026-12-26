//! What a test says of what the shell reads of the stand-in device: the computer's name, the numbers and
//! the bytes of the generator of random numbers, and the setting of how dates and numbers are written.

use super::TestDevice;

impl TestDevice {
    /// Makes the name that the system gives the computer `name`, or none, which it is
    /// [`DEVICE_NAME`] until a test sets it.
    pub fn set_device_name(&self, name: Option<&str>) {
        self.state().device_name = name.map(str::to_owned);
    }

    /// Makes each read of the device's name fail from here on.
    pub fn fail_device_name(&self) {
        self.state().device_name_fails = true;
    }

    /// Makes the number that the generator of random numbers gives `number`, or none, where it
    /// fails. It is 0 until a test sets it.
    pub fn set_random(&self, number: Option<u32>) {
        self.state().random = number;
    }

    /// Makes the generator of random numbers give no bytes from here on, where `fails`, and the
    /// system's otherwise, as it does until a test sets it.
    pub fn fail_random_bytes(&self, fails: bool) {
        self.state().random_bytes_fail = fails;
    }

    /// Makes the setting of how dates and numbers are written `setting`, or none, which it is
    /// until a test sets it.
    pub fn set_region_setting(&self, setting: Option<&str>) {
        self.state().region_setting = setting.map(str::to_owned);
    }

    /// Makes each read of the setting of how dates and numbers are written fail from here on.
    pub fn fail_region_setting(&self) {
        self.state().region_setting_fails = true;
    }
}
