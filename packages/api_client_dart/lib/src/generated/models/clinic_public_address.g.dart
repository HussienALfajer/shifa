// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'clinic_public_address.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ClinicPublicAddress _$ClinicPublicAddressFromJson(Map<String, dynamic> json) =>
    ClinicPublicAddress(
      address: json['address'] as String?,
      redirectsUntil: json['redirectsUntil'] == null
          ? null
          : DateTime.parse(json['redirectsUntil'] as String),
      site: json['site'] as PublicSiteOrigin,
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$ClinicPublicAddressToJson(
  ClinicPublicAddress instance,
) => <String, dynamic>{
  'address': instance.address,
  'redirectsUntil': instance.redirectsUntil?.toIso8601String(),
  'site': instance.site,
  'version': instance.version,
};
