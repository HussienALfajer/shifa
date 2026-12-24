// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'update_branch_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

UpdateBranchRequest _$UpdateBranchRequestFromJson(Map<String, dynamic> json) =>
    UpdateBranchRequest(
      address: json['address'] as String?,
      areaId: json['areaId'] as String?,
      cityId: json['cityId'] as String?,
      expectedUpdatedAt: json['expectedUpdatedAt'] == null
          ? null
          : DateTime.parse(json['expectedUpdatedAt'] as String),
      landmark: json['landmark'] as String?,
      name: json['name'] as String?,
      phone: json['phone'] as String?,
      pin: json['pin'] == null
          ? null
          : GeoPin.fromJson(json['pin'] as Map<String, dynamic>),
      publicPhone: json['publicPhone'] as String?,
      timeZone: json['timeZone'] as IanaTimeZone?,
    );

Map<String, dynamic> _$UpdateBranchRequestToJson(
  UpdateBranchRequest instance,
) => <String, dynamic>{
  'address': ?instance.address,
  'areaId': ?instance.areaId,
  'cityId': ?instance.cityId,
  'expectedUpdatedAt': ?instance.expectedUpdatedAt?.toIso8601String(),
  'landmark': ?instance.landmark,
  'name': ?instance.name,
  'phone': ?instance.phone,
  'pin': ?instance.pin,
  'publicPhone': ?instance.publicPhone,
  'timeZone': ?instance.timeZone,
};
