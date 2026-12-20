import mongoose from "mongoose";
import { User } from "../models/User.js";
import { Vehicle } from "../models/Vehicle.js";
import { connectToDatabase } from "../lib/db.js";
import type { CreateVehicleProfileRequest } from "../schemas/vehicles.js";
import { validateCatalogueVariantForVehicle } from "./vehicleCatalogService.js";
import { getPrimaryVehicle, getProfileDetails, hashProfileDetails, toVehicleProfileResponse, VehicleProfileError } from "./vehicleService.js";
import { vehicleCreationIndexReady } from "./vehicleCreationIndex.js";

export async function listSavedVehicles(userId:string) {
  const selected=await getPrimaryVehicle(userId);
  const documents=await Vehicle.find({userId,confirmationStatus:"user-confirmed",$or:[{creationStatus:"completed"},{creationStatus:{$exists:false}},...(selected?[{_id:selected.id}]:[])]}).sort({createdAt:-1});
  const vehicles=[];
  for(const vehicle of documents){
    try{await vehicle.validate();vehicles.push(toVehicleProfileResponse(vehicle));}
    catch{/* Invalid/incomplete reservations are handled by the existing creation recovery flow. */}
  }
  return {vehicles,selectedVehicleId:selected?.id??null};
}

export async function createAdditionalVehicle(userId:string,data:CreateVehicleProfileRequest,key:string) {
  await connectToDatabase();
  if(!mongoose.isValidObjectId(userId)||!await User.exists({_id:userId}))throw new VehicleProfileError("User not found",404);
  const details=getProfileDetails(data),hash=hashProfileDetails({...details,operation:"additional"});
  const resolve=async()=>{
    const existing=await Vehicle.findOne({userId,creationIdempotencyKey:key});
    if(!existing)return null;
    if(existing.creationPurpose!=="additional" || existing.creationPayloadHash!==hash)throw new VehicleProfileError("This creation key was already used with different details",409);
    await existing.validate();
    return toVehicleProfileResponse(existing);
  };
  const replay=await resolve();if(replay)return replay;
  if(!await vehicleCreationIndexReady())throw new VehicleProfileError("Vehicle saving is temporarily unavailable. Please try again later.",503);
  if(data.catalogueVariantId&&!await validateCatalogueVariantForVehicle(data.catalogueVariantId,{make:data.make,model:data.model,year:data.year,trim:data.trim??undefined}))throw new VehicleProfileError("The configuration does not match the reviewed vehicle",400);
  const vehicle=new Vehicle({...details,vehicleModel:data.model,userId,confirmationStatus:"user-confirmed",confirmedAt:new Date(),creationIdempotencyKey:key,creationPayloadHash:hash,creationStatus:"completed",creationPurpose:"additional"});
  try{await vehicle.save();return toVehicleProfileResponse(vehicle)}
  catch(error){
    if(error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError)throw new VehicleProfileError("Review the vehicle details before saving",400);
    try{const persisted=await resolve();if(persisted)return persisted}catch(readError){if(readError instanceof VehicleProfileError)throw readError}
    throw new VehicleProfileError("The save result is uncertain. Check your saved vehicles or retry the same request.",503);
  }
}

export async function selectSavedVehicle(userId:string,vehicleId:string,expectedSelectedVehicleId:string|null) {
  await connectToDatabase();
  if(!mongoose.isValidObjectId(vehicleId))throw new VehicleProfileError("Vehicle not found",404);
  const target=await Vehicle.findOne({_id:vehicleId,userId,confirmationStatus:"user-confirmed"});
  if(!target || (target.creationStatus&&target.creationStatus!=="completed"))throw new VehicleProfileError("Vehicle not found",404);
  try{await target.validate()}catch{throw new VehicleProfileError("Review this vehicle before selecting it",409)}
  const selected=await getPrimaryVehicle(userId);
  if(selected?.id===target.id)return selected;
  if((selected?.id??null)!==expectedSelectedVehicleId)throw new VehicleProfileError("Your selected vehicle changed. Check your vehicles and try again.",409);
  const user=await User.findById(userId).select("primaryVehicleId");
  if(!user)throw new VehicleProfileError("User not found",404);
  // Do not overwrite a selection made after the ownership/readiness check above.
  if(selected && user.primaryVehicleId?.toString()!==selected.id)throw new VehicleProfileError("Your selected vehicle changed. Check your vehicles and try again.",409);
  if(!selected&&user.primaryVehicleId){
    const usable=await getPrimaryVehicle(userId);
    if(usable)throw new VehicleProfileError("Your selected vehicle changed. Check your vehicles and try again.",409);
  }
  try{
    const updated=await User.findOneAndUpdate({_id:userId,primaryVehicleId:user.primaryVehicleId??null},{$set:{primaryVehicleId:target._id}},{new:true});
    if(!updated)throw new VehicleProfileError("Your selected vehicle changed. Check your vehicles and try again.",409);
  }catch(error){
    try{const readback=await getPrimaryVehicle(userId);if(readback?.id===target.id)return readback}catch{/* A failed read is not confirmed success. */}
    if(error instanceof VehicleProfileError)throw error;
    throw new VehicleProfileError("The selection result is uncertain. Check your saved vehicles before retrying.",503);
  }
  const confirmed=await getPrimaryVehicle(userId);
  if(confirmed?.id!==target.id)throw new VehicleProfileError("Your selection changed. Check your vehicles again.",409);
  return confirmed;
}
