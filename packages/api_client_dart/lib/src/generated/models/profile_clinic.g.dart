// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'profile_clinic.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ProfileClinic _$ProfileClinicFromJson(Map<String, dynamic> json) =>
    ProfileClinic(
      agreed: json['agreed'] as bool,
      clinicId: json['clinicId'] as String,
      hiddenByClinic: HiddenParts.fromJson(
        json['hiddenByClinic'] as Map<String, dynamic>,
      ),
      listing: Listing.fromJson(json['listing'] as Map<String, dynamic>),
      name: json['name'] as String,
      onlineBookings: (json['onlineBookings'] as num).toInt(),
      page: json['page'] as String?,
    );

Map<String, dynamic> _$ProfileClinicToJson(ProfileClinic instance) =>
    <String, dynamic>{
      'agreed': instance.agreed,
      'clinicId': instance.clinicId,
      'hiddenByClinic': instance.hiddenByClinic,
      'listing': instance.listing,
      'name': instance.name,
      'onlineBookings': instance.onlineBookings,
      'page': instance.page,
    };
