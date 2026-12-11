//! Password ownership and CLI planning stay inside the controller, never in Tauri or IPC.
use crate::{Adapter,Receipt,secret::Secret};

pub trait Environment {
    fn privacy_ready(&mut self)->bool{true}
    fn interface_open(&mut self)->std::result::Result<bool,()>;
    fn available(&mut self)->bool;
    fn credential(&mut self)->std::result::Result<Secret,()>;
    /// Implementations must suppress arguments, stdout, stderr and credential material in diagnostics.
    fn run(&mut self,arguments:&[&str])->std::result::Result<i32,()>;
}
// The native environment is separate. IPC callers cannot select a process or supply its password.
pub struct PasswordAdapter<E:Environment> { environment:E }
impl<E:Environment> PasswordAdapter<E> {pub fn new(environment:E)->Self{Self{environment}}}
impl<E:Environment> Adapter for PasswordAdapter<E> {
    fn execute(&mut self,block:&str,blocked:bool)->Receipt {
        match self.environment.interface_open() {Ok(false)=>{},Ok(true)=>return Receipt::UiOpen,Err(())=>return Receipt::Unavailable};
        match self.environment.available() {true=>{},false=>return Receipt::Unavailable};
        match self.environment.privacy_ready(){true=>{},false=>return Receipt::UnsafeEnvironment};
        let secret=match self.environment.credential() {Ok(value)=>value,Err(())=>return Receipt::Rejected};
        match secret.with_cli_arguments(block,blocked,|arguments|self.environment.run(arguments)) {
            Ok(Ok(0))=>Receipt::Applied,_=>Receipt::Unknown,
        }
    }
}

#[cfg(test)] mod quals {
    use super::*;
    struct Fake { open:bool,wrong:bool,calls:usize }
    impl Environment for Fake {
        fn interface_open(&mut self)->std::result::Result<bool,()>{Ok(self.open)}
        fn available(&mut self)->bool{true}
        fn credential(&mut self)->std::result::Result<Secret,()>{Secret::synthetic(match self.wrong{true=>"SYNTHETIC_WRONG_credential_12345",false=>"SYNTHETIC_ONLY_credential_12345"}).map_err(|_|())}
        fn run(&mut self,args:&[&str])->std::result::Result<i32,()>{self.calls+=1;assert_eq!(args[1],"Synthetic designated block");assert_eq!(args[2],"-password");Ok(match args[3]=="SYNTHETIC_ONLY_credential_12345"{true=>0,false=>1})}
    }
    #[test] fn nonzero_vendor_exit_is_unknown_and_cannot_authorize_automatic_replay(){let mut adapter=PasswordAdapter::new(Fake{open:false,wrong:true,calls:0});assert_eq!(adapter.execute("Synthetic designated block",false),Receipt::Unknown);assert_eq!(adapter.environment.calls,1);}
    #[test] fn open_interface_does_not_even_read_a_credential_or_execute_a_command(){let mut adapter=PasswordAdapter::new(Fake{open:true,wrong:false,calls:0});assert_eq!(adapter.execute("Synthetic designated block",true),Receipt::UiOpen);assert_eq!(adapter.environment.calls,0);}
    #[test] fn valid_synthetic_password_can_start_and_stop_only_the_designated_literal_argument(){let mut adapter=PasswordAdapter::new(Fake{open:false,wrong:false,calls:0});for blocked in [true,false]{assert_eq!(adapter.execute("Synthetic designated block",blocked),Receipt::Applied);}assert_eq!(adapter.environment.calls,2);}
    #[test] fn privacy_refusal_happens_before_a_password_can_be_read_or_a_command_can_run(){
        struct Refused;impl Environment for Refused{
            fn privacy_ready(&mut self)->bool{false}
            fn interface_open(&mut self)->std::result::Result<bool,()>{Ok(false)}
            fn available(&mut self)->bool{true}
            fn credential(&mut self)->std::result::Result<Secret,()>{panic!("A privacy refusal must not read a credential")}
            fn run(&mut self,_:&[&str])->std::result::Result<i32,()>{panic!("A privacy refusal must not dispatch")}
        }
        assert_eq!(PasswordAdapter::new(Refused).execute("Synthetic designated block",true),Receipt::UnsafeEnvironment);
    }
}
