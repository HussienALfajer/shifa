// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'favourite_drug_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FavouriteDrugRequest _$FavouriteDrugRequestFromJson(
  Map<String, dynamic> json,
) => FavouriteDrugRequest(
  dose: json['dose'] == null
      ? null
      : Dose.fromJson(json['dose'] as Map<String, dynamic>),
);

Map<String, dynamic> _$FavouriteDrugRequestToJson(
  FavouriteDrugRequest instance,
) => <String, dynamic>{'dose': instance.dose};
